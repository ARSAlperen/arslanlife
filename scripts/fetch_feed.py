import json,os
from pathlib import Path
import aciklayan as a
L=json.loads((Path(__file__).parent/"adres.json").read_text())
EN={"Hollow":"Silksong Steelslayer trailer","Final":"Final Fantasy 7 Revelation gameplay","İzmir":"","Peru":"Takanakuy fight","Endonezya":"Indonesia landslide christmas"}
k=[{"id":str(i),"title":t,"summary":"","publishedAt":0,"gorsel":" ".join(t.replace("'"," ").split()[:6]),"gorselEn":EN.get(t.split("'")[0].split()[0],"")} for i,t in enumerate(L)]
for x in k:
    if "fok" in x["title"]: x["gorsel"]="İzmir balıkçı ağı yavru fok"; print("FOK ADAY",a.ara({"tr":x["gorsel"],"en":""},0)[:14])
a.haber_videolari(k,os.environ.get("GEMINI_API_KEY",""),40)
