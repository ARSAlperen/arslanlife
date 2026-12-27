import json,os,sys,time,re,urllib.request,concurrent.futures as cf
sys.path.insert(0,'scripts'); import gemini_sor as g, ff
K=os.environ['GEMINI_API_KEY'].strip(); V='vMDoOWct6F4'; U='https://www.youtube.com/watch?v='+V
def bilgi():
    try: print('BIL oembed',ff.http_get('https://www.youtube.com/oembed?format=json&url='+U,timeout=15)[:600])
    except Exception as e: print('BIL oembed',e)
    try:
        h=ff.http_get(U+'&hl=en',timeout=20); h=h if isinstance(h,str) else h.decode()
        for k in('lengthSeconds','ownerChannelName','externalChannelId','publishDate','shortDescription','viewCount','category'):
            m=re.search(r'"%s":"((?:[^"\\]|\\.)*)"'%k,h); print('BIL',k,m and m[1][:2500])
        print('BIL altyazi','captionTracks' in h, re.search(r'"playabilityStatus":\{"status":"(\w+)"',h))
    except Exception as e: print('BIL sayfa',e)
IST=('Bu videoyu baştan sona izle ve dinle. SADECE JSON: {"kanal":"","konusmaci":"","dil":"","sure":"dk:sn","konu":"tek cümle","baslik":"Türkçe, en fazla 90 karakter, somut","ozet":"3-4 cümle, videonun asıl söylediği şeyler","odak":[{"an":"dk:sn","baslik":"kısa","ne":"2-3 cümle: anlatılanın KENDİSİ, sayılar, adlar, örnekler"}],"oneri":["izleyicinin yapabileceği somut şeyler"],"bolum":"film|oyun|seyahat|bilim|teknoloji|spor|ekonomi|tarih|ilginc"} odak: videodaki sırayla 6-10 madde. Metinde ya da görüntüde olmayan şeyi uydurma. "video bundan bahsediyor" deme, söyleneni yaz.')
def sor(model,dusuk):
    t=time.time(); a={"responseMimeType":"application/json","temperature":0.2}
    if dusuk: a["mediaResolution"]="MEDIA_RESOLUTION_LOW"
    b=json.dumps({"contents":[{"parts":[{"fileData":{"fileUri":U}},{"text":IST}]}],"generationConfig":a}).encode()
    try:
        r=urllib.request.Request(f"{g.TABAN}models/{model}:generateContent",data=b,headers={"Content-Type":"application/json","x-goog-api-key":K})
        j=json.loads(urllib.request.urlopen(r,timeout=75).read())
        return f"VID {model} dusuk={dusuk} {time.time()-t:.0f}sn {json.dumps(j.get('usageMetadata'))}\nVID "+''.join(p.get('text','') for p in j['candidates'][0]['content']['parts'] if not p.get('thought')).replace('\n',' ')
    except urllib.error.HTTPError as e: return f"VID {model} {e.code} {e.read()[:400]}"
    except Exception as e: return f"VID {model} {type(e).__name__} {time.time()-t:.0f}"
M=g.modeller(K); print('VID modeller',M)
with cf.ThreadPoolExecutor(5) as h:
    b=h.submit(bilgi)
    for x in h.map(lambda m: sor(m,True),M[:3]): print(x)
    b.result()
