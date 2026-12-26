import json,os,re,urllib.request,urllib.parse,concurrent.futures as cf
from pathlib import Path
import metin, gemini_sor
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
def al(u,t=15,h=None):
    r=urllib.request.Request(u,headers={"User-Agent":UA,"Accept-Language":"tr-TR,tr;q=0.9,en;q=0.8",**(h or {})})
    with urllib.request.urlopen(r,timeout=t) as y: return y.read().decode("utf-8","replace")
def f(x):
    ad,u=x
    try:
        s=al(u); m=metin.sayfadan(s); i=s.lower().find("<article")
        return f"SAYFA {ad} | {len(s)} | article@{i} | metin {len(m)} | basliksay {m.count('## ')} | {u[-50:]} || {m[:160]!r}", m
    except Exception as e: return f"SAYFA {ad} | HATA {type(e).__name__} {str(e)[:60]} | {u}",""
U=json.loads((Path(__file__).parent/"adres.json").read_text())
with cf.ThreadPoolExecutor(12) as ex: R=list(ex.map(f,U))
for (a,m),u in zip(R,U): print(a)
for (a,m) in R[:4]: print("OZEL",m[:3500].replace("\n"," / ")); print()
for u in ("https://deadline.com/v/film/feed/","https://www.eurogamer.net/feed","https://www.polygon.com/feed/","https://feeds.feedburner.com/ign/games-all","https://variety.com/v/film/feed/","https://www.motorsport.com/rss/f1/news/","https://theaviationist.com/feed/","https://www.technologyreview.com/feed/","https://pitchfork.com/feed/feed-news/rss"):
    try:
        s=al(u); l=re.findall(r"<content:encoded>([\s\S]*?)</content:encoded>",s); print("RSS",u,len(l),[len(metin.duz(x.replace("<![CDATA[","").replace("]]>",""))) for x in l[:5]])
    except Exception as e: print("RSS",u,e)
for q in ("manyetik raylı tren nasıl çalışır","maglev train how it works","sinematografi nedir"):
    try:
        s=al("https://www.youtube.com/results?"+urllib.parse.urlencode({"search_query":q,"sp":"EgIYAQ=="}),20,{"Cookie":"CONSENT=YES+1; SOCS=CAI"})
        v=re.findall(r'"videoRenderer":\{"videoId":"([\w-]{11})".*?"title":\{"runs":\[\{"text":"(.*?)"\}.*?"simpleText":"([\d:]+)"',s)
        print("ARAMA",q,len(s),v[:8],len(set(re.findall(r'/shorts/([\w-]{11})',s))),re.findall(r'"accessibilityText":"([^"]{5,140})"',s)[:5])
    except Exception as e: print("ARAMA",q,e)
for k in ("UUSHsXVk37bltHxD1rDPwtNM8Q","UUSHsooa4yRKGN_zEE8iknghZA"):
    try:
        s=al("https://www.youtube.com/playlist?list="+k,20,{"Cookie":"CONSENT=YES+1; SOCS=CAI"}); print("LISTE",k,len(s),len(set(re.findall(r'/shorts/([\w-]{11})',s))),len(set(re.findall(r'"videoId":"([\w-]{11})"',s))),re.findall(r'"accessibilityText":"([^"]{5,140})"',s)[:5])
    except Exception as e: print("LISTE",e)
key=os.environ.get("GEMINI_API_KEY","")
for m in gemini_sor.modeller(key)[:3]:
    for u in (U[0][1],U[3][1]):
        try:
            g=json.dumps({"contents":[{"parts":[{"text":f"Read {u} and list the concrete items (names, quotes) it contains, short."}]}],"tools":[{"url_context":{}}]}).encode()
            r=urllib.request.Request(f"{gemini_sor.TABAN}models/{m}:generateContent",data=g,headers={"Content-Type":"application/json","x-goog-api-key":key})
            j=json.loads(urllib.request.urlopen(r,timeout=60).read()); c=j["candidates"][0]
            print("URLC",m,json.dumps(c.get("urlContextMetadata"))[:200],"".join(p.get("text","") for p in c["content"]["parts"])[:700].replace("\n"," / "))
        except Exception as e: print("URLC",m,type(e).__name__,str(e)[:80])
