import sys,re,time
sys.path.insert(0,'scripts'); import ff
import xml.etree.ElementTree as ET, concurrent.futures as cf
from suzgec import konu_mu
L="gameranxTV SkillUp DigitalFoundry GMTK Nerdwriter1 LikeStoriesofOld ThomasFlight StudioBinder NewRockstars Driver61 WeAreTheRace ChainBear scottmanley EverydayAstronaut astrumspace pbsspacetime TwoMinutePapers aiexplained-official mkbhd Mrwhosetheboss MentourPilot RealEngineering MustardChannel RickBeato Polyphonic aragusea JKenjiLopezAlt RefikaninMutfagi YesTheory RickSteves KaraandNate TheB1M stewarthicks JeffNippard veritasium DonutMedia EngineeringExplained BBCEarth TomScottGo johnnyharris Wendoverproductions halfasinteresting RealLifeLore 3blue1brown NileRed PracticalEngineeringChannel answerinprogress eons CGPGrey EconomicsExplained PatrickRothfuss TheArtAssignment GreatArtExplained SmarterEveryDay stevemould historia-civilis OverSimplified ToldinStone Vox".split()
A='{http://www.w3.org/2005/Atom}'
def bak(a):
    try:
        h=ff.http_get(f'https://www.youtube.com/@{a}',timeout=15); k=re.search(r'(?:"externalId":"|channel_id=|/channel/)(UC[\w-]{22})',h)[1]
        r=ET.fromstring(ff.http_get(f'https://www.youtube.com/feeds/videos.xml?playlist_id=UULF{k[2:]}',timeout=15)); e=r.findall(A+'entry')
        n=[(time.time()*1000-ff.parse_pubdate_ms(x.findtext(A+'published'),0))/864e5 for x in e]
        return f"KN {a}|{k}|{e[0].findtext(A+'author/'+A+'name')}|14gun:{sum(d<14 for d in n)}|son:{n[0]:.0f}g|"+' ; '.join(x.findtext(A+'title')[:55] for x in e[:2])
    except Exception as x: return f"KN {a}|YOK {type(x).__name__} {str(x)[:60]}"
with cf.ThreadPoolExecutor(4) as h:
    for s in h.map(bak,L): print(s)
