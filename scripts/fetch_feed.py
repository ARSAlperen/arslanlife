import os,sys,json,time
sys.path.insert(0,'scripts'); import ff, kanal_video as k
A={"duz": ff.duz_metin, "diz": ff.siraya_diz, "yapim": ff.yapim_oku, "oyun": ff.oyun_oku, "surum": ff.OZET_SURUM, "zaman": lambda s: ff.parse_pubdate_ms(s, int(time.time()*1000))}
k.EN_COK=1
l,d=k.topla({},os.environ['GEMINI_API_KEY'].strip(),ff.http_get,A)
import aciklayan
print('KDEN',d,[aciklayan.oynar(c['kisaVideo']['video']) for c in l])
for c in l: print('KANAL',json.dumps(c,ensure_ascii=False))
