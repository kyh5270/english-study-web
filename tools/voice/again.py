"""다르게 들린 말을 여러 방식으로 다시 만들어 받아쓰고, 원문에 가장 가깝게 들리는 것을 남긴다. 지금 것보다 나아지지 않으면 그대로 둔다.
사용법: again.py 목록.json 모델폴더 출력폴더 결과.json [지금 음성이 있는 폴더, 없으면 public]"""
import json,os,re,subprocess,sys,time
import numpy as np
from faster_whisper import WhisperModel
from render import Model,VOICES,join,level,loud,measure,trim,LONGEST,RATE
from hear import far,hear,letters,sounder
STEADY=dict(revision='d1d751a5f8271d482d14ca55d9e2deeebbae577f',compute_type='int8')
def after(x):
    """앞말을 붙여 만든 소리에서 마지막 쉼 뒤만 떼어 낸다. 쉼이 뚜렷하지 않으면 쓰지 않는다."""
    q=loud(x);q=q<max(q)*.03;runs=[];i=0
    while i<len(q):
        j=i
        while j<len(q) and q[j]==q[i]: j+=1
        if q[i] and j-i>=12 and i>20 and j<len(q)-12: runs.append((i,j))
        i=j
    return x[(runs[-1][1]-3)*240:] if runs else None
def tidy(x):
    """끝에 붙은 작은 군소리를 뺀다. 마지막 큰 소리 뒤에 쉼이 있고 그 뒤가 작고 짧을 때만 뺀다."""
    q=loud(x);m=max(q);i=len(q)-1
    while i>0 and q[i]<m*.02: i-=1
    j=i
    while j>0 and q[j]>=m*.02: j-=1
    s=j
    while s>0 and q[s]<m*.02: s-=1
    return x[:(s+5)*240] if i-j<12 and j-s>=4 and s>20 and max(q[j:i+1])<m*.12 else x
def ways(k,l,v):
    gb=l['acc']=='gb';ps=[l['p']] if isinstance(l['p'],str) else l['p']
    if l.get('one'):
        p=ps[0].strip(' .');lead='sˈA, '
        for q,s in ((p+'.',.92),(p+'.',.84),(p+'!',.92),(p,.84),(p+',',.9)): yield trim(k(q,v,s))
        for s in (.92,.84):
            y=after(k(f'{lead}{p}.',v,s))
            if y is not None: yield trim(y)
        return
    m=re.match(r'[ABCD]\. ',l['text'])
    if m:
        name={'A':'ˈA','B':'bˈi','C':'sˈi','D':'dˈi'}[m[0][0]];name+='ː' if gb and m[0][0]!='A' else ''
        rest=re.sub(r'^\S+\s+','',ps[0]);body=[rest,*ps[1:]]
        for s in (.96,.9): yield join([trim(k(name+'.',v,.9)),join([trim(k(p,v,s)) for p in body],7000)],7200)
    for s in (.9,.86,1.0): yield join([trim(k(p,v,s)) for p in ps],7000)
def finish(x):
    x=level(x);e=min(480,len(x));x=x.copy();x[-e:]*=np.linspace(1,0,e)
    return np.concatenate([np.zeros(1400,np.float32),x,np.zeros(2400,np.float32)]).astype(np.float32)
if __name__=='__main__':
    src,home,out,report=sys.argv[1:5];root=(sys.argv[5:] or ['public'])[0];fast=WhisperModel('base.en',compute_type='int8',revision='3d3d5dee26484f91867d81cb899cfcf72b96be6c');L=json.load(open(src));k=Model(home);sounds=sounder();w=WhisperModel('small.en',**STEADY);R=[];t=time.time()
    def wave(x):
        y=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(RATE),'-ac','1','-i','-','-f','f32le','-ar','16000','-'],input=x.tobytes(),capture_output=True,check=True).stdout,np.float32);return np.concatenate([np.zeros(4000,np.float32),y,np.zeros(5000,np.float32)])
    def score(l,x):
        h=hear(w,wave(x),5)
        return (0 if far(letters(l['text']),letters(h))<=1 else far(sounds(l['text']),sounds(h))),h
    for i,l in enumerate(L):
        raw=subprocess.run(['ffmpeg','-v','error','-i',f"{root}/{l['file']}",'-f','f32le','-ar',str(RATE),'-ac','1','-'],capture_output=True,check=True).stdout
        now=np.frombuffer(raw,np.float32)
        # 가벼운 모델이 바로 알아들으면 더 볼 것이 없다
        if far(letters(l['text']),letters(hear(fast,wave(now),1)))<=1: continue
        was,heard=score(l,now);best=(was,None,heard)
        for x in ways(k,l,VOICES[l['acc']][l['who']]):
            if best[0]==0: break
            for y in (x,tidy(x)):
                n,longest=measure(y,18,.025)
                if not l.get('one') and (n<l['stops'] or longest>LONGEST): continue
                y=finish(y);s,h=score(l,y)
                if s<best[0]: best=(s,y,h)
                if s==0: break
        if best[1] is not None:
            f=f"{out}/{l['file']}";os.makedirs(os.path.dirname(f),exist_ok=True)
            subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(RATE),'-ac','1','-i','-','-b:a','32k','-map_metadata','-1','-f','mp3',f],input=best[1].tobytes(),check=True)
        R.append({'acc':l['acc'],'who':l['who'],'text':l['text'],'was':was,'now':best[0],'heard':heard,'now_heard':best[2],'file':l['file']})
        if i%20==0: print(i,'/',len(L),round(time.time()-t),'초',flush=True)
    json.dump(R,open(report,'w'),ensure_ascii=False,indent=0)
    print('다시 만든 말',sum(r['now']<r['was'] for r in R),'/',len(R),'정확히 들리게 된 말',sum(r['now']==0<r['was'] for r in R))
