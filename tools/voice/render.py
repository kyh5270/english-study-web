"""음성을 만들고 그 자리에서 쉼과 빠르기를 잰다. 기준에 못 미치면 다른 방식으로 다시 만든다.
사용법: render.py us|gb prep결과.json 모델폴더 출력폴더 [ex|one|rest] [W|M]"""
import json,sys,os,subprocess,re,time,numpy as np
from multiprocessing import Pool
VOICES={'us':{'W':'af_heart','M':'am_michael','N':'af_bella'},
        'gb':{'W':{'bf_emma':.5,'af_heart':.5},'M':{'bm_george':.5,'am_michael':.5},'N':{'bf_isabella':.5,'af_bella':.5}}}
RATE=24000;LONGEST=4.5
class Model:
    def __init__(s,home):
        import onnxruntime as ort
        from kokoro_onnx.config import DEFAULT_VOCAB
        o=ort.SessionOptions();o.intra_op_num_threads=1;s.home=home;s.vocab=DEFAULT_VOCAB;s.styles={}
        s.run=ort.InferenceSession(f'{home}/model.onnx',o,providers=['CPUExecutionProvider']).run
    def style(s,v):
        k=str(v)
        if k not in s.styles:
            read=lambda n:np.fromfile(f'{s.home}/{n}.bin',dtype=np.float32).reshape(-1,1,256)
            s.styles[k]=read(v) if isinstance(v,str) else sum(w*read(n) for n,w in v.items())
        return s.styles[k]
    def __call__(s,ph,v,speed):
        t=[s.vocab[c] for c in ph]
        return s.run(None,{'input_ids':[[0,*t,0]],'style':s.style(v)[len(t)],'speed':np.array([speed],dtype=np.float32)})[0].reshape(-1)
def loud(x,n=240): return np.sqrt((x[:len(x)//n*n].reshape(-1,n)**2).mean(1))
def trim(x,th=0.006):
    i=np.where(loud(x)>th)[0]
    return x[max(0,i[0]-3)*240:(i[-1]+6)*240] if len(i) else x
def measure(x,least=14,hush=.04):
    """least(1/100초) 넘게 조용한 곳의 수와, 쉬지 않고 이어 읽은 가장 긴 시간(초). 만들 때는 압축하면 흐려질 몫만큼 더 길고 조용하기를 요구한다."""
    q=loud(x);q=q<max(q)*hush;runs=[];s=0;n=len(q)
    i=0
    while i<n:
        if q[i]:
            j=i
            while j<n and q[j]: j+=1
            if j-i>=least and min((~q[:i]).sum(),(~q[j:]).sum())>=12: runs.append((i-s)/100);s=j
            i=j
        else: i+=1
    return len(runs),max(runs+[(n-s)/100])
def level(x): return x*min(0.09/max(1e-4,np.sqrt((x[np.abs(x)>.01]**2).mean())),.95/np.abs(x).max())
def join(xs,gap): return np.concatenate([y for i,x in enumerate(xs) for y in ([np.zeros(gap,np.float32)] if i else [])+[x]])
def make(k,l,v):
    if l.get('one'): return trim(k(l['p'],v,0.92)),None
    ps=[l['p']] if isinstance(l['p'],str) else l['p'];base=0.92 if l.get('ex') else 0.96;best=None
    def whole(speed): return join([trim(k(p,v,speed)) for p in ps],7000)
    def apart(speed): return join([trim(k(c,v,speed)) for p in ps for c in re.split(r'(?<=[,.;:?!—]) ',p) if re.search('[a-zA-Zəɪʊɛæɔɑʌɜɒ]',c)],5800)
    for how in (lambda:whole(base),lambda:whole(base-.05),lambda:apart(base-.02)):
        x=how();n,longest=measure(x,18,.025);short=max(0,l['stops']-n)+max(0,longest-LONGEST)
        if best is None or short<best[0]: best=(short,x,n,longest)
        if short==0: break
    return best[1],best
k=None
def init(home):
    global k;k=Model(home)
def job(a):
    l,out,voices=a;f=f"{out}/{l['file']}"
    if os.path.exists(f): return None
    x,how=make(k,l,voices[l['who']]);x=level(x)
    e=min(480,len(x));x[-e:]*=np.linspace(1,0,e);x=np.concatenate([np.zeros(1400,np.float32),x,np.zeros(2400,np.float32)])
    os.makedirs(os.path.dirname(f),exist_ok=True)
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(RATE),'-ac','1','-i','-','-b:a','32k','-map_metadata','-1','-f','mp3',f+'.tmp'],input=x.astype(np.float32).tobytes(),check=True);os.rename(f+'.tmp',f)
    return how and [l['text'],l['stops'],how[2],round(how[3],2),round(how[0],2)]
if __name__=='__main__':
    acc,src,home,out=sys.argv[1:5] # acc가 all이면 목록의 acc를 따른다
    L=json.load(open(src))
    kind=lambda l:'ex' if l.get('ex') else 'one' if l.get('one') else 'rest'
    if len(sys.argv)>5: L=[l for l in L if kind(l)==sys.argv[5]]
    if len(sys.argv)>6: L=[l for l in L if l['who']==sys.argv[6]]
    t=time.time();bad=0
    with Pool(4,init,(home,)) as p:
        for i,r in enumerate(p.imap(job,((l,out,VOICES[l['acc'] if acc=='all' else acc]) for l in L),chunksize=4)):
            if r and r[4]>0: bad+=1;print('기준 미달',r,flush=True)
            if i%200==0: print(i,len(L),'미달',bad,round(time.time()-t),flush=True)
    print('끝',len(L),'미달',bad,flush=True)
