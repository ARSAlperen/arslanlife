import sys,os,json,time
sys.path.insert(0,'scripts'); import ff, kanal_video as k
k.EN_COK=1; k.KANALLAR=[x for x in k.KANALLAR if x[1]=='New Rockstars']
A={"duz":ff.duz_metin,"diz":ff.siraya_diz,"yapim":ff.yapim_oku,"oyun":ff.oyun_oku,"surum":4,"zaman":lambda s:ff.parse_pubdate_ms(s,int(time.time()*1000))}
c,s=k.topla({},os.environ["GEMINI_API_KEY"],ff.http_get,A); print("SAY",s)
for x in c: print("KART "+json.dumps(x,ensure_ascii=False))
