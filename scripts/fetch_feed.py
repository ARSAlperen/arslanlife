import sys,time,concurrent.futures as cf
sys.path.insert(0,'scripts'); import ff,re,urllib.request
L={'BBC Travel':'https://www.bbc.com/travel/feed.rss','BBC Travel 2':'https://feeds.bbci.co.uk/travel/rss.xml','NYT Travel':'https://rss.nytimes.com/services/xml/rss/nyt/Travel.xml','CN Traveler':'https://www.cntraveler.com/feed/rss','Smithsonian Travel':'https://www.smithsonianmag.com/rss/travel/','Independent Travel':'https://www.independent.co.uk/travel/rss','Euronews Travel':'https://www.euronews.com/rss?level=theme&name=travel','CNN Travel':'http://rss.cnn.com/rss/edition_travel.rss','Travel+Leisure':'https://www.travelandleisure.com/feeds/all.rss.xml','AFAR':'https://www.afar.com/index.rss','Lonely Planet':'https://www.lonelyplanet.com/news/feed','Lonely Planet 2':'https://www.lonelyplanet.com/articles/feed','NatGeo Travel':'https://www.nationalgeographic.com/travel/rss','Time Out':'https://www.timeout.com/travel/feed.rss','Time Out 2':'https://www.timeout.com/feed.rss','Nomadic Matt':'https://www.nomadicmatt.com/feed/','Points Guy':'https://thepointsguy.com/feed/','Wanderlust':'https://www.wanderlustmagazine.com/feed/','Matador':'https://matadornetwork.com/feed/','Fodors':'https://www.fodors.com/news/feed','Travel off path':'https://www.traveloffpath.com/feed/','Skift':'https://skift.com/feed/','Telegraph':'https://www.telegraph.co.uk/travel/rss.xml','Guardian':'https://www.theguardian.com/uk/travel/rss','Secret Flying':'https://www.secretflying.com/feed/','DW Travel':'https://rss.dw.com/rdf/rss-en-travel','Rough Guides':'https://www.roughguides.com/feed/','Culture Trip':'https://theculturetrip.com/feed','Guardian UNESCO':'https://whc.unesco.org/en/news/rss/','Colossal':'https://www.thisiscolossal.com/feed/'}
def b(k):
    try:
        r=urllib.request.urlopen(urllib.request.Request(L[k],headers={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36','Accept':'application/rss+xml,application/xml,*/*'}),timeout=15).read().decode('utf8','ignore')
        it=re.findall(r'<item[ >].*?</item>|<entry[ >].*?</entry>',r,re.S)[:40]; d=[re.search(r'<(?:pubDate|published|dc:date|updated)[^>]*>([^<]+)',x) for x in it]
        t=lambda x:re.sub(r'<!\[CDATA\[|\]\]>','',re.search(r'<title[^>]*>(.*?)</title>',x,re.S)[1]).strip()[:70]; u=lambda x:(re.search(r'<link[^>]*>\s*(?:<!\[CDATA\[)?(https?[^<\]]+)',x) or re.search(r'<link[^>]*href="([^"]+)',x))[1].strip()
        o=[]
        for x in it[:2]:
            og,g=ff.fetch_article_body_and_og(u(x)); o.append((len(g or ''),bool(og)))
        return f'KAY {k} | {len(it)} | {[m[1][:22] for m in d if m][:1]+[m[1][:22] for m in d if m][9:10]} | gövde {o} | {[t(x) for x in it[:4]]}'
    except Exception as e: return f'KAY {k} | HATA {str(e)[:80]}'
with cf.ThreadPoolExecutor(12) as p:
    for r in p.map(b,L): print(r,flush=True)
