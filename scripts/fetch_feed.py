import os,json,time,urllib.request as U,urllib.error
from concurrent.futures import ThreadPoolExecutor
K=os.environ["GEMINI_API_KEY"];T="https://generativelanguage.googleapis.com/v1beta/"
L=json.loads(U.urlopen(U.Request(T+"models?pageSize=200",headers={"x-goog-api-key":K}),timeout=20).read())["models"]
A=[m["name"][7:] for m in L if "generateContent" in m.get("supportedGenerationMethods",[])]
print("PROB LISTE",A)
def dene(m):
    try:
        t=time.time();y=json.loads(U.urlopen(U.Request(T+f"models/{m}:generateContent",data=json.dumps({"contents":[{"parts":[{"text":"Yalnız 'tamam' yaz."}]}]}).encode(),headers={"Content-Type":"application/json","x-goog-api-key":K}),timeout=40).read())
        return m,200,round(time.time()-t,1),y.get("modelVersion")
    except urllib.error.HTTPError as e:
        b=e.read()
        try: v=[(x.get("quotaId"),x.get("quotaValue")) for d in json.loads(b)["error"].get("details",[]) for x in d.get("violations",[])]
        except Exception: v=[]
        return m,e.code,v,(b[:160] if not v else "")
    except Exception as e: return m,type(e).__name__
S=[m for m in A if not any(x in m for x in("image","tts","audio","robotics","computer","live","embedding","lyria","veo","research","banana"))]
with ThreadPoolExecutor(5) as h:
    for r in h.map(dene,S): print("PROB",*r)
