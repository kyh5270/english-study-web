"""완성된 mp3를 다시 풀어 쉼을 잰다. 만드는 쪽의 기록을 믿지 않는다.
사용법: check.py 목록.json 음성폴더 결과.json  결과: {억양:{이름:[있어야 할 쉼, 잰 쉼, 쉬지 않고 읽은 가장 긴 초]}}"""
import json,os,re,sys,subprocess,numpy as np
from multiprocessing import Pool
from render import measure,RATE,LONGEST
CHOICE=re.compile(r'[A-D]\. ')
name=lambda f:''.join(f[:-4].split('/')[-2:])
def one(a):
    l,root=a
    raw=subprocess.run(['ffmpeg','-v','error','-i',f"{root}/{l['file']}",'-f','f32le','-ar',str(RATE),'-ac','1','-'],capture_output=True,check=True).stdout
    n,longest=measure(np.frombuffer(raw,np.float32));return l['file'],[l.get('stops',0),n,round(longest,2)]
if __name__=='__main__':
    src,root,out=sys.argv[1:4];L=[l for l in json.load(open(src)) if (len(l['text'].split())>=8 or CHOICE.match(l['text'])) and os.path.exists(f"{root}/{l['file']}")]
    R={'us':{},'gb':{}}
    with Pool(4) as p:
        for f,r in p.imap_unordered(one,((l,root) for l in L),chunksize=16): R['gb' if f.startswith('voice-gb') else 'us'][name(f)[:8]]=r
    json.dump(R,open(out,'w'));bad=[r for x in R.values() for r in x.values() if r[1]<r[0] or r[2]>LONGEST+.5];print('잰 것',len(L),'기준 미달',len(bad),bad[:8])
