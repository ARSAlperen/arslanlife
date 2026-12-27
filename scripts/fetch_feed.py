import json,os,sys
sys.path.insert(0,'scripts'); import ff
K=os.environ['GEMINI_API_KEY'].strip()
ff.RSS_SOURCES=[r for r in ff.RSS_SOURCES if r[1] in ff.SEYAHAT]
r=ff.fetch_rss_cards(4,(),K); l=r[0] if isinstance(r,tuple) else r
A=('Hotels Our','Harry Potter','Avebury','Afro-Brazilian','make the most','shipwreck','Torquay','Isle of Wight','hell')
for c in ff.polish_with_gemini([c for c in l if any(a in c['title'] for a in A)],K): print('KART '+c['title'],c.get('ai'),[(y['ad'],y['sehir'],y['kod']) for y in c.get('yerler') or []])
