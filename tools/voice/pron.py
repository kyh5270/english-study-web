import json,re,warnings;warnings.filterwarnings('ignore')
from misaki import en
g=en.G2P(trf=False,british=False,fallback=None)
IPA=json.load(open(__import__('pathlib').Path(__file__).parents[2]/'content/words/ipa.json'))
def conv(i):
    i=i.replace('eɪ','A').replace('aɪ','I').replace('oʊ','O').replace('aʊ','W').replace('ɔɪ','Y').replace('tʃ','ʧ').replace('dʒ','ʤ').replace('ː','').replace('ər','əɹ').replace('ɜr','ɜɹ').replace('r','ɹ')
    i=re.sub(r'(?<![AIOWYiuɑɔ])e','ɛ',i).replace('e','ɛ')
    # 강세 표시는 모음 바로 앞에 둔다
    return re.sub(r'([ˈˌ])([^AIOWYiuɑɔɛæʌəɪʊɜˈˌ ]*)',r'\2\1',i)
V='AIOWYiuɑɔɛæʌəɪʊɜ'
def sig(p):
    v=[(m.group(1)=='ˈ',m.group(2)) for m in re.finditer(r'([ˈˌ]?)(['+V+'ᵊ])',p)]
    return next((i for i,(s,_) in enumerate(v) if s),0),next((x for s,x in v if s),v[0][1] if v else '')
