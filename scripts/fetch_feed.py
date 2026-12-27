import json,os,sys,time,re,urllib.request,concurrent.futures as cf
import xml.etree.ElementTree as ET
sys.path.insert(0,'scripts'); import gemini_sor as g, ff
K=os.environ['GEMINI_API_KEY'].strip(); V='vMDoOWct6F4'; U='https://www.youtube.com/watch?v='+V
def bilgi():
    try:
        h=ff.http_get('https://www.youtube.com/@EnisKirazogluvideolar',timeout=20); h=h if isinstance(h,str) else h.decode()
        kid=re.search(r'(?:"externalId":"|channel_id=|/channel/)(UC[\w-]{22})',h)[1]; print('BIL kanal',kid)
        for on in('UULF','UUSH'):
            x=ff.http_get(f'https://www.youtube.com/feeds/videos.xml?playlist_id={on}{kid[2:]}',timeout=15); r=ET.fromstring(x)
            for e in r.findall('{http://www.w3.org/2005/Atom}entry'):
                t=e.findtext('{http://www.w3.org/2005/Atom}title'); i=e.findtext('{http://www.youtube.com/xml/schemas/2015}videoId'); d=e.find('.//{http://search.yahoo.com/mrss/}description')
                print('BIL',on,i,e.findtext('{http://www.w3.org/2005/Atom}published'),t, ('ACIKLAMA '+(d.text or '').replace('\n',' / ')[:3500]) if i==V else '')
    except Exception as e: print('BIL hata',type(e).__name__,e)
IST=('Bu videoyu baştan sona dinle. SADECE JSON: {"sure":"dk:sn","sponsor":["reklam olduğu için özete girmeyenler"],"ozet":"3-4 cümle, videonun asıl vardığı sonuç","liste":[{"sira":null,"an":"dk:sn","ad":"oyunun özgün adı","yorum":"kanal sahibinin söylediği asıl gerekçe, 1-2 cümle","begendi":true}],"en_iyi":"","en_kotu":""} liste: videoda sıralanan BÜTÜN oyunlar, videodaki sırayla, sonuna kadar; videoda söylenen sıra numarası varsa sira. Konukların kendi seçimlerini kanal sahibinin listesine karıştırma, yorumda belirt. Söylenmeyeni uydurma. Videonun bölümleri: 02:46 sıra 31-25, 10:33 sıra 24-21, 13:55 sıra 20-11, 28:54 sıra 10-6, 40:40 sıra 5-2, 50:13 birinci.')
def sor(ad,model,fps,b0=None,b1=None):
    t=time.time(); m={"fps":fps}
    if b0 is not None: m.update(startOffset=f"{b0}s",endOffset=f"{b1}s")
    b=json.dumps({"contents":[{"parts":[{"fileData":{"fileUri":U},"videoMetadata":m},{"text":IST}]}],"generationConfig":{"responseMimeType":"application/json","temperature":0.1,"mediaResolution":"MEDIA_RESOLUTION_LOW","maxOutputTokens":16000}}).encode()
    try:
        j=json.loads(urllib.request.urlopen(urllib.request.Request(f"{g.TABAN}models/{model}:generateContent",data=b,headers={"Content-Type":"application/json","x-goog-api-key":K}),timeout=85).read())
        return f"VID {ad} {model} {time.time()-t:.0f}sn {json.dumps(j.get('usageMetadata'))}\nVID "+re.sub(r'\s+',' ',''.join(p.get('text','') for p in j['candidates'][0]['content']['parts'] if not p.get('thought')))
    except urllib.error.HTTPError as e: return f"VID {ad} {model} {e.code} {e.read()[:700]}"
    except Exception as e: return f"VID {ad} {model} {type(e).__name__} {time.time()-t:.0f}"
for t in range(3):
    x=sor('tam','gemini-3.1-flash-lite',.1); print(x)
    if ' 503 ' not in x[:60] and 'Timeout' not in x[:80]: break
    time.sleep(8)
