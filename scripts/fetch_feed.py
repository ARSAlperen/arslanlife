import urllib.request,re,concurrent.futures as cf,time
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
U="""https://www.beyazperde.com/rss/haberler.xml
https://www.beyazperde.com/rss/haberler/
https://www.filmloverss.com/feed/
https://www.episodedergi.com/feed/
https://frpnet.net/feed
https://www.merlininkazani.com/rss
https://www.merlininkazani.com/feed
https://www.bolumsonucanavari.com/rss
https://www.bolumsonucanavari.com/feed
https://www.atarita.com/feed/
https://oyungezer.com.tr/feed
https://oyungezer.com.tr/rss
https://www.technopat.net/kategori/oyun/feed/
https://www.technopat.net/feed/
https://www.turunculevye.com/feed/
https://www.multiplayer.com.tr/feed/
https://www.ntv.com.tr/sanat.rss
https://www.ntv.com.tr/yasam.rss
https://www.ntv.com.tr/n-life.rss
https://www.trthaber.com/kultur_sanat_articles.rss
https://variety.com/v/film/feed/
https://variety.com/v/tv/feed/
https://deadline.com/feed/
https://feeds.feedburner.com/ign/games-all
https://www.eurogamer.net/feed
https://blog.playstation.com/feed/
https://www.theguardian.com/film/rss
https://www.theguardian.com/tv-and-radio/rss
https://www.theguardian.com/games/rss
https://www.polygon.com/feed/
https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml
https://bigumigu.com/feed/
https://www.motorsport.com/rss/f1/news/
https://tr.motorsport.com/rss/f1/news/""".split()
def f(u):
    try:
        r=urllib.request.Request(u,headers={"User-Agent":UA,"Accept-Language":"tr-TR,tr;q=0.9"})
        with urllib.request.urlopen(r,timeout=15) as y: b=y.read().decode("utf-8","replace")
        it=re.findall(r"<(?:item|entry)[\s>].*?</(?:item|entry)>",b,re.S)
        t=[re.sub(r"<!\[CDATA\[|\]\]>","",re.search(r"<title[^>]*>(.*?)</title>",x,re.S)[1]).strip()[:90] for x in it[:4]]
        d=[(re.search(r"<(?:pubDate|published|updated)>(.*?)<",x) or [0,'?'])[1][:25] for x in (it[:1]+it[-1:])]
        return f"KAYNAK {u} | {len(it)} | {d} | img {sum(bool(re.search('enclosure|media:|<img',x)) for x in it)} | {t}"
    except Exception as e: return f"KAYNAK {u} | HATA {type(e).__name__} {str(e)[:60]}"
if __name__=="__main__":
    with cf.ThreadPoolExecutor(12) as ex:
        for r in ex.map(f,U): print(r)
