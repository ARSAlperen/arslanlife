import json,os,re,sys,time,urllib.request,concurrent.futures as cf
sys.path.insert(0,'scripts'); import ff, aciklayan as A
K=os.environ['GEMINI_API_KEY'].strip()
def yt():
    d=json.load(open('data/feed.json')); L=[(v['kanal'],v['video']) for v in d['videolar']]+[(c['kisaVideo']['kanal'],c['kisaVideo']['video']) for c in d['cards'] if c.get('kisaVideo')]
    def b(x):
        o=[x[0][:22],x[1]]
        try:
            r=urllib.request.Request(f'https://www.youtube-nocookie.com/embed/{x[1]}?enablejsapi=1&origin=https%3A%2F%2Farsalperen.github.io',headers={'User-Agent':A.UA,'Referer':'https://arsalperen.github.io/'})
            s=urllib.request.urlopen(r,timeout=15).read().decode('utf8','replace'); m=re.search(r'previewPlayabilityStatus.{0,300}',s); o.append(m[0][:200] if m else f'yok {len(s)}')
        except Exception as e: o.append(repr(e)[:80])
        try:
            g=json.dumps({"videoId":x[1],"context":{"client":{"clientName":"WEB_EMBEDDED_PLAYER","clientVersion":"1.20261220.01.00","hl":"en","gl":"TR"},"thirdParty":{"embedUrl":"https://arsalperen.github.io/"}}}).encode()
            r=urllib.request.Request('https://www.youtube.com/youtubei/v1/player?prettyPrint=false',data=g,headers={'Content-Type':'application/json','User-Agent':A.UA,'Origin':'https://www.youtube.com','Referer':'https://arsalperen.github.io/'})
            p=json.loads(urllib.request.urlopen(r,timeout=15).read())['playabilityStatus']; o.append(json.dumps({k:p.get(k) for k in('status','reason','playableInEmbed')}))
        except Exception as e: o.append(repr(e)[:80])
        return o
    with cf.ThreadPoolExecutor(4) as ex:
        for o in ex.map(b,L[::2]+[('Formula 1','k8Z4FW5MMK0')]): print('YT',*o,sep=' | ')
def oz():
    d=json.load(open('data/feed.json')); pat=re.compile('Petunia|boş zamana|Avengers: Doomsday Noel|Clint Eastwood|Bernie|milyarder|Werwulf|Riemann')
    l=[c for c in d['cards'] if pat.search(c['title'])][:12]
    def y(c):
        c=dict(c,**(c.get('en') or {})); c.pop('ai',None); c['parcalar']=[]; c['dil']='en' if c['source'] in ff.YABANCI else 'tr'; c['_og'],c['_rawBody']=ff.fetch_article_body_and_og(c['url']); print('GÖVDE',c['source'],len(c['_rawBody']),c['title']); return c
    l=[y(c) for c in l]
    for c in l:
        if 'Petunia' in c['title']: print('ASIL',c['_rawBody'][:9000])
    for c in ff.polish_with_gemini(l,K): print('KART '+json.dumps({k:c.get(k) for k in('title','summary','highlights','anlatti','liste','sirali','kim','deep')},ensure_ascii=False,indent=1))
yt(); oz()
