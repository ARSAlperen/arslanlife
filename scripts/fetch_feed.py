import re,urllib.request,concurrent.futures as cf
import metin
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
def al(u,t=15):
    r=urllib.request.Request(u,headers={"User-Agent":UA,"Accept-Language":"tr-TR,tr;q=0.9,en;q=0.8"})
    with urllib.request.urlopen(r,timeout=t) as y: return y.read().decode("utf-8","replace")
s=al("https://deadline.com/lists/10-funniest-celebrity-quotes-2026/")
print("PMC",len(s),[ (m.start(),s[m.start():m.start()+200].replace("\n"," ")) for m in re.finditer("pmcGallery|pmc-list|pmcList",s)][:12])
print("SAY",s.count("Image Credit"),s.count("Harrelson"),[s[m.start()-80:m.start()+160].replace("\n"," ") for m in re.finditer("Harrelson",s)][:12])
print("BAG",sorted(set(re.findall(r'href="(https://deadline.com/lists/10-funniest[^"]+)"',s)))[:20])
print("LAZY",[x[:200] for x in re.findall(r'<(?:div|section|a|button)[^>]+(?:load-?more|infinite|lazy-load|data-(?:next|page|slides))[^>]*>',s)[:10]])
def g(u):
    try: return u,metin.sayfadan(al(u))
    except Exception as e: return u,str(e)
for u,m in cf.ThreadPoolExecutor(8).map(g,["https://deadline.com/lists/10-funniest-celebrity-quotes-2026/","https://deadline.com/2026/12/biggest-international-media-stories-2027-predictions-1237250583/","https://www.trthaber.com/haber/bilim-teknoloji/","https://www.polygon.com/low-commitment-jrpgs/"]): print("METIN",u,len(m),m.replace("\n"," / ")[:2500])
