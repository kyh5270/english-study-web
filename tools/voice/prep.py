"""앱이 읽는 말을 발음 기호로 바꾼다. 사용법: prep.py us|gb 말목록.json 결과.json"""
import json,re,sys,pathlib,warnings;warnings.filterwarnings('ignore')
from pron import conv,IPA,V
from breath import breathe,cuts_of,letters
from misaki import en
import misaki.espeak as es
from kokoro_onnx.config import DEFAULT_VOCAB as VOC
HERE=pathlib.Path(__file__).parent;ACC,SRC,OUT=sys.argv[1:4];GB=ACC=='gb'
USE=set('overlap relapse refill overflow discard redo reheat bow wind survey object transfer ferment invalid permit tear outsource'.split())
FIX={'hoesik':'hwˈAʃˌɪk','Busan':'bˈusɑn','Daejeon':'dˈAʤʌn','Minjun':'mˈɪnʤun','kiki':'kˈiki','bouba':'bˈubə','Duarte':'dwˈɑɹtA','retile':'ɹitˈIl','Ellery':'ˈɛləɹi','enquiry':'ɪnkwˈIəɹi','Alvarez':'ˈælvəɹˌɛz','surest':'ʃˈʊɹəst','copied':'kˈɑpid','napron':'nˈApɹən','onboard':'ˌɑnbˈɔɹd','Moreno':'məɹˈinO','Namsan':'nˈɑmsɑn','Cityline':'sˈɪɾilˌIn','noticeboard':'nˈOɾəsbˌɔɹd','centimetres':'sˈɛntəmˌiɾəɹz','10:00':'tˈɛn','8:15':'ˌAt fɪftˈin','Hey!':'hˈA','skincare':'skˈɪnkɛɹ','Kyungho':'kjˈʌŋhO'}
IN=json.load(open(HERE/'fix-in.json'));BR=json.load(open(HERE/'fix-gb.json'))
if GB: FIX=BR['oov']
oov={};fb0=es.EspeakFallback(british=GB)
def fb(t):
    if t.text in FIX: return FIX[t.text],4
    r=fb0(t);oov[t.text]=r[0];return r
g=en.G2P(trf=False,british=GB,fallback=fb)
def stress(p):return p if 'ˈ' in p else re.sub('(['+V+'])',r'ˈ\1',p,count=1)
ours={k:stress(conv(v)) for k,v in IPA.items()}
clean=lambda k:re.sub(r'\s+',' ',re.sub(r'\.{3}(ing)?|~',' ',k)).strip()
xs=BR['in'] if GB else {clean(k):{w:stress(conv(i)) for w,i in v.items()} for k,v in IN.items()}
L=json.load(open(SRC));P=cuts_of(HERE.parents[1]/'content/words/pauses.json')
for l in L:
    t=l['text'].replace('’',"'");k=t.lower()
    if k in ours and l['who'] in 'WM':
        l['one']=1;l['p']=BR['one'].get(k) or g(t)[0] if GB else ours[k] if k in USE else g(t)[0]
    else:
        l['ex']=int(t in P);t,l['stops']=breathe(t,P.get(t));t,n=letters(t);l['stops']+=n
        for w,ip in xs.get(l['text'],{}).items(): t=re.sub(rf'\b({w})\b',lambda m:f'[{m[1]}](/{ip}/)',t,count=1,flags=re.I)
        ps=[]
        # 긴 글은 문장 단위로 나눈다
        for s in [t] if len(t)<=280 else re.split(r'(?<=[.?!])(?<!Mr\.)(?<!Ms\.)(?<!Dr\.)(?<!Mrs\.)\s+',t):
            p=g(s)[0]
            if ps and len(ps[-1])+len(p)<300: ps[-1]+=' '+p
            else: ps.append(p)
        l['p']=ps
    if GB: l['file']=l['file'].replace('voice/','voice-gb/',1)
    for p in [l['p']] if isinstance(l['p'],str) else l['p']:
        b=[c for c in p if c not in VOC]
        if b or len(p)>505: print('문제',t[:60],b,len(p))
json.dump(L,open(OUT,'w'),ensure_ascii=False)
print(len(L),'개. 사전에 없어 규칙으로 읽은 말:',oov)
