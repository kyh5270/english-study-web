"""녹음을 받아써 원문과 견준다. 사용법: hear.py 말목록.json 몇번째 몫의수 결과.json. 다르게 들린 말만 남긴다."""
import difflib,json,re,subprocess,sys,time
import numpy as np
from faster_whisper import WhisperModel
from misaki import en,espeak
letters=lambda s:re.sub(r'[^a-z0-9]','',s.lower())
def sounder():
    g=en.G2P(trf=False,british=False,fallback=espeak.EspeakFallback(british=False))
    return lambda s:re.sub(r'[^\w]|[ˈˌːᵊ]','',g(re.sub(r'\s+',' ',re.sub(r'[~“”"]|\.{3}',' ',s.replace('’',"'"))).strip())[0] or '').replace('ɾ','t').replace('T','t')
def far(a,b):
    """a에만 있거나 b에만 있는 글자 수"""
    m=sum(x.size for x in difflib.SequenceMatcher(None,a,b,autojunk=False).get_matching_blocks());return len(a)+len(b)-2*m
def hear(m,x,beam):
    s,_=m.transcribe(x,beam_size=beam,language='en',condition_on_previous_text=False);return ' '.join(a.text.strip() for a in s)
if __name__=='__main__':
    src,part,n,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
    L=[{**l,'acc':a,'file':l['file'] if a=='us' else l['file'].replace('voice/','voice-gb/',1)} for l in json.load(open(src)) for a in ('us','gb')][part::n]
    fast=WhisperModel('base.en',compute_type='int8',revision='3d3d5dee26484f91867d81cb899cfcf72b96be6c');best=None
    sounds=sounder()
    bad=[];t=time.time()
    for i,l in enumerate(L):
        raw=subprocess.run(['ffmpeg','-v','error','-i','public/'+l['file'],'-f','f32le','-ar','16000','-ac','1','-'],capture_output=True).stdout
        x=np.concatenate([np.zeros(5000,np.float32),np.frombuffer(raw,np.float32),np.zeros(6000,np.float32)])
        if far(letters(l['text']),letters(hear(fast,x,1)))<=1: continue
        best=best or WhisperModel('small.en',compute_type='int8',revision='d1d751a5f8271d482d14ca55d9e2deeebbae577f')
        h=hear(best,x,5)
        if far(letters(l['text']),letters(h))<=1: continue
        a,b=sounds(l['text']),sounds(h);d=far(a,b)
        if d>2: bad.append({'acc':l['acc'],'who':l['who'],'far':d,'share':round(d/max(1,len(a)+len(b)),3),'text':l['text'],'heard':h,'file':l['file']})
        if i%200==0: print(i,'/',len(L),len(bad),round(time.time()-t),'초',flush=True)
    json.dump(bad,open(out,'w'),ensure_ascii=False,indent=0)
    print('들은 말',len(L),'다르게 들린 말',len(bad),round(time.time()-t),'초')
