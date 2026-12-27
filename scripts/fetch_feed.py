import sys,os,time,json
sys.path.insert(0,'scripts');import gemini_sor as g
K=os.environ["GEMINI_API_KEY"];print("PROB",g.modeller(K));H=[m for m in g.modeller(K) if m in g.EK_MODEL or m.startswith("gemma")]
g.time.sleep=lambda n:0
for m in H:
    g._modeller[:]=[m];t=time.time()
    r=g.sor('Haber: "Porto metro line D reopened after 14 months of works costing 288 million euros; daily ridership is expected to reach 90,000." Bunu Türkçe haber kartı yap. JSON: {"title":"en çok 60 karakter","summary":"iki cümle, sayılar dahil"}',K,{"temperature":0.2,"maxOutputTokens":4000},tur=1)
    print("PROB",m,round(time.time()-t,1),json.dumps(r,ensure_ascii=False))
