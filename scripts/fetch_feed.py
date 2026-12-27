import json,os,sys,time,concurrent.futures as cf
sys.path.insert(0,'scripts'); import ff
K=os.environ['GEMINI_API_KEY'].strip()
ff.RSS_SOURCES=[r for r in ff.RSS_SOURCES if r[1] in ff.SEYAHAT or r[1]=='NTV Türkiye']
r=ff.fetch_rss_cards(4,(),K); l=r[0] if isinstance(r,tuple) else r
print('KART SAYI',len(l)); S=[c for c in l if c['source'] in ff.SEYAHAT]
for c in S: print('KAY',c['source'],'|',len(c.get('_rawBody') or ''),'|',bool(c.get('image')),'|',c['title'][:90])
A=('winter walks','Lucas Bravo','Moonstruck','Market Cruise','Avebury','Harry Potter','Oslo','Scotland During','Afro-Brazilian','Torquay','Hotels Our','cave people'); sec=[c for c in S if any(a in c['title'] for a in A)]
for c in ff.polish_with_gemini(sec,K): print('KART '+json.dumps({k:c.get(k) for k in('source','title','ai','yerler','yapimlar')},ensure_ascii=False))
