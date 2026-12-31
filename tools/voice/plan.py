"""아직 녹음이 없는 말만 골라 여러 대가 나눠 만들 목록으로 쪼갠다. 녹음이 있는지는 content/voice의 목록과 음성 저장소 폴더(VOICE_REPO)로 안다. 사용법: plan.py 몫의수 출력폴더 us.json gb.json [다시 만들 파일 이름 목록 again.json]"""
import json,os,sys
n,out,*src=sys.argv[1:];n=int(n);L=[];again=set(json.load(open(src.pop()))) if os.path.basename(src[-1])=='again.json' else None
home=os.environ.get('VOICE_REPO','.')
def listed(acc):
    f=json.load(open(f'content/voice/{acc}.json'));s=f['names']+f.get('more','');return {s[i:i+8] for i in range(0,len(s),8)}
have={a:listed(a) for a in ('us','gb')}
name=lambda file:''.join(file[:-4].split('/')[-2:])[:8]
for f in src:
    acc='gb' if os.path.basename(f).startswith('gb') else 'us'
    L+=[{**l,'acc':acc} for l in json.load(open(f)) if (l['file'] in again if again is not None else name(l['file']) not in have[acc] and not os.path.exists(f"{home}/{l['file']}"))]
L.sort(key=lambda l:-len(l['text']));os.makedirs(out,exist_ok=True)
for i in range(n): json.dump(L[i::n],open(f'{out}/{i}.json','w'),ensure_ascii=False)
print('만들 말',len(L))
