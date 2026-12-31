"""숨 쉴 자리에 쉼표를 넣는다. 음성 모델은 쉼표가 있어야 끝까지 고르게 쉰다."""
import json,re
END=re.compile(r'[,.;:?!—…]["”\')]*$')
STRONG=set('that which who when while because if and but so or before after until since where although unless than'.split())
WEAK=set('with for during without through instead'.split())
MOST=10 # 쉼 없이 이어 읽는 낱말 수. 전치사 앞에서는 MOST+4를 넘을 때만 쉰다
def cuts_of(path):
    """pauses.json의 '/' 자리. 문장 -> 그 앞에서 쉬는 낱말 번호"""
    out={}
    for m in json.load(open(path)):
        n=0;c=[]
        for part in m.split(' / ')[:-1]: n+=len(part.split());c.append(n)
        out[m.replace(' / ',' ').replace('’',"'")]=c
    return out
def halve(w,a,b,cut):
    """a부터 b 앞까지가 길면 뜻이 갈리는 말 앞에서 나눈다."""
    if b-a<=MOST: return
    mid=(a+b)/2
    for words in (STRONG,WEAK) if b-a>MOST+4 else (STRONG,):
        at=[i for i in range(a+4,b-3) if w[i].lower() in words and w[i-1].lower() not in STRONG|WEAK]
        if at:
            i=min(at,key=lambda i:abs(i-mid));cut.add(i);halve(w,a,i,cut);halve(w,i,b,cut);return
def breathe(text,cuts=None):
    """쉼표를 넣은 글과, 문장 안에서 쉬어야 하는 횟수를 돌려준다."""
    w=text.split();cut=set(cuts or [])
    edge=[0]+sorted(cut|{i+1 for i,x in enumerate(w[:-1]) if END.search(x)})+[len(w)]
    if cuts is None:
        for a,b in zip(edge,edge[1:]): halve(w,a,b,cut)
    out=[x+',' if i+1 in cut and not END.search(x) else x for i,x in enumerate(w)]
    return ' '.join(out),sum(bool(END.search(x)) and not re.fullmatch(r'(Mr|Ms|Mrs|Dr|[ap]\.m|[A-Z])\.',x) for x in out[:-1])
def letters(text):
    """'A. The man', 'in Hall B. The first'의 마침표를 머리글자가 아닌 끝맺음으로 읽게 떼어 놓고, 늘어난 쉼의 수와 함께 돌려준다. A는 관사로 읽지 않게 발음을 정한다."""
    return re.subn(r'(?<![.\w])([A-Z])\.(?=\s)',lambda m:('[A](/ˈA/)' if m[1]=='A' else m[1])+' .',text)
