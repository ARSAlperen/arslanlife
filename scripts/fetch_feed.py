import json,os,re,sys,time,urllib.request,concurrent.futures as cf
sys.path.insert(0,'scripts'); import ff, aciklayan as A
K=os.environ['GEMINI_API_KEY'].strip()
def yt():
    d=json.load(open('data/feed.json')); V=d['videolar']; k=A.oynayanlar(V,lambda v:v['video']); print('YT',len(V),len(k),sorted({v['kanal'] for v in V if v not in k}),sorted({v['kanal'] for v in k}))
    N=[c['kisaVideo'] for c in d['cards'] if c.get('kisaVideo')]+d['aciklayan']; k=A.oynayanlar(N,lambda v:v['video']); print('YT haber+bilgi',len(N),len(k),[(v['kanal'],v['video']) for v in N if v not in k])
def oz():
    d=json.load(open('data/feed.json')); pat=re.compile('boş zamana|Avengers: Doomsday Noel|İzlenme Rekoru|milyarder|Emily in Paris|Eser Kazandır|Puan Durumu|gişe|Prens|Oyuncu|Yönetmen|Mekies')
    l=[c for c in d['cards'] if pat.search(c['title'])][:12]
    def y(c):
        c=dict(c,**(c.get('en') or {})); c.pop('ai',None); c['parcalar']=[]; c['dil']='en' if c['source'] in ff.YABANCI else 'tr'; c['_og'],c['_rawBody']=ff.fetch_article_body_and_og(c['url']); print('GÖVDE',c['source'],len(c['_rawBody']),c['title']); return c
    l=[y(c) for c in l]
    for c in l:
        if 'Petunia' in c['title']: 0 and print('ASIL',c['_rawBody'][:9000])
    for c in ff.polish_with_gemini(l,K): print('KART '+json.dumps({k:c.get(k) for k in('title','summary','highlights','anlatti','liste','sirali','kim','deep')},ensure_ascii=False,indent=1))
oz()
