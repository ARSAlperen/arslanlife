// JARVIS kapısının sunucu testi: gerçek Worker ortamında, sahte Gemini, arama ve push ile. Çalıştırma: npm i --no-save miniflare@4 && node tools/kapi_testi.mjs
import { Miniflare } from 'miniflare'; import crypto from 'crypto'; import fs from 'fs';
const K = new URL('../bildirim/', import.meta.url).pathname;
const kp=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'}), jwk=kp.privateKey.export({format:'jwk'});
const tel=crypto.createECDH('prime256v1');tel.generateKeys();
let gem=[],push=0,gemHata=0,istemler=[],arama=0,pushUc=[];
const outbound=async(r)=>{const u=new URL(r.url);
 if(u.hostname==='generativelanguage.googleapis.com'){const b=await r.json();istemler.push(b.contents[0].parts[0].text);if(gemHata>0){gemHata--;return new Response('x',{status:429});}const g=gem.shift();return Response.json({candidates:[{content:{parts:[{text:typeof g==='string'?g:JSON.stringify(g)}]}}]});}
 if(u.hostname==='api.tavily.com'){arama++;return Response.json({results:[{url:'https://ornek.com/a',title:'A otel',content:'kedi kabul eder',published_date:'2026-12-20'},{url:'https://ornek.org/b',title:'B',content:'x'}]});}
 push++;pushUc.push(u.pathname);return new Response('',{status:201});};
const mf=new Miniflare({modules:[{type:'ESModule',path:K+'worker.js'},{type:'ESModule',path:K+'jarvis.js'}],modulesRoot:K,compatibilityDate:'2026-06-01',durableObjects:{KUTU:{className:'Kutu',useSQLite:true}},bindings:{ANAHTAR:'gizli',VAPID_ACIK:'x',VAPID_OZEL:JSON.stringify(jwk)},outboundService:outbound});
const P=async(o)=>(await mf.dispatchFetch('http://x/',{method:'POST',body:JSON.stringify({anahtar:'gizli',...o})})).json();
const J=async(yol,g='',h={'content-type':'text/plain'})=>{const r=await mf.dispatchFetch('http://x/j/'+yol,{method:'POST',body:g||undefined,headers:h});return r.text()};
let n=0,h=0;const T=(ad,v)=>{n++;if(!v){h++;console.log('OLMADI',ad)}};
for(const k of ['alperen','zeynep'])T('kaydol',(await P({is:'kaydol',kisi:k,abonelik:{endpoint:'https://web.push.apple.com/'+k,keys:{p256dh:tel.getPublicKey('base64url'),auth:crypto.randomBytes(16).toString('base64url')}}})).ok);
const {izin}=await P({is:'kapi-ac',kisi:'alperen',gemini:'G',tavily:'T'}); T('izin',izin?.length>=20);
T('aynı izin',(await P({is:'kapi-ac',kisi:'alperen',gemini:'G',tavily:'T'})).izin===izin);
const ayar={ad:'JARVIS',kisi:'A',isler:['alisveris_ekle','hatirlat','esine_yaz','harcama_ekle','is_birak','haber_bekle','etkinlik_ekle','film_ekle'],sor:['harcama_ekle'],karisma:['film_ekle'],es:'zeynep',esSessiz:null,modeller:['gemini-x-flash-lite','gemini-x-flash'],kural:' KURAL'};
T('yaz',(await P({is:'kapi-yaz',kisi:'alperen',bilgi:'AJANDA: konser',tarif:'- x',ayar})).ok);
T('yanlış izin',/geçmiyor/.test(await J('alperen/'+'a'.repeat(24),'merhaba')));
gem=[{yanit:'Süt listende.',isler:[{is:'alisveris_ekle',urunler:['süt']},{is:'hatirlat',metin:'ocak',dakika:20},{is:'esine_yaz',metin:'geç kalıyorum',_gitti:true},{is:'harcama_ekle',tutar:5},{is:'film_ekle',ad:'x'},{is:'sil_hepsini'}]}];
push=0;let y=await J(`alperen/${izin}`,'süt ekle');console.log(y);
T('cevap',y.startsWith('Süt listende.')&&/Onayın/.test(y)&&/karışmamamı/.test(y)); T('eş push',pushUc.at(-1)==='/zeynep');T('kural',istemler.at(-1).endsWith(' KURAL')&&istemler.at(-1).includes('AJANDA: konser'));
let a=await P({is:'kapi-al',kisi:'alperen'});console.log(JSON.stringify(a.l));
T('kuyruk',a.l.length===1&&a.l[0].isler.length===4&&a.l[0].isler[1].saat&&!a.l[0].isler[1].dakika&&a.l[0].isler[2]._gitti===true&&a.l[0].isler[3]._onay);
T('sırada hatırlatma',(await P({is:'durum'})).sirada===1);
let z=await P({is:'kapi-al',kisi:'zeynep'});T('eş alışveriş',z.es.length===1&&z.es[0].isler.length===1);
await P({is:'kapi-tamam',kisi:'zeynep',es:[z.es[0].id]});a=await P({is:'kapi-al',kisi:'alperen'});T('es alındı',!a.l[0].isler.some(i=>i.is==='alisveris_ekle'));
await P({is:'kapi-tamam',kisi:'alperen',l:[a.l[0].id]});T('hatırlatma çıktı',(await P({is:'durum'})).sirada===0);T('boş',(await P({is:'kapi-al',kisi:'alperen'})).l.length===0);
let g0=istemler.length;T('kod',/doğrulama kodu/.test(await J(`alperen/${izin}/bak`,'Doğrulama kodunuz 123456'))&&istemler.length===g0);
gem=[{yanit:'Randevu yazdım.',isler:[{is:'etkinlik_ekle',baslik:'Diş',tarih:'yarın'},{is:'esine_yaz',metin:'para yolla'}]}];push=0;
await J(`alperen/${izin}/bak`,'Randevunuz yarın 14:00');a=await P({is:'kapi-al',kisi:'alperen'});T('bak',a.l[0].kip==='bak'&&/^\d{4}/.test(a.l[0].isler[0].tarih)&&a.l[0].isler[1]._onay&&push===1);
gem=[{yanit:'Konsere gidiyorsun.',isler:[{is:'alisveris_ekle'}]}];T('araba',await J(`alperen/${izin}/araba`)==='Konsere gidiyorsun.');T('araba kuyruksuz',(await P({is:'kapi-al',kisi:'alperen'})).l.length===1);
g0=istemler.length;for(const s of ['görüşürüz','Tamam bu kadar.','Teşekkürler Jarvis','','Tamam, görüşürüz Jarvis'])T('veda '+s,await J(`alperen/${izin}`,s)==='Görüşürüz.');T('veda sessiz',istemler.length===g0);
gem=[{yanit:'Kapattım, görüşürüz',isler:[]}];T('yanlış veda',!/görüşürüz/i.test(await J(`alperen/${izin}`,'süpürgeyi kapat'))&&istemler.length===g0+1);
T('çağrı yok',(await P({is:'kapi-cagri',kisi:'alperen'})).cagri===false);await J('alperen/'+'a'.repeat(24)+'/ac');T('yanlış izinle çağrı yok',(await P({is:'kapi-cagri',kisi:'alperen'})).cagri===false);await J(`alperen/${izin}/ac`);T('çağrı eşe gitmez',(await P({is:'kapi-cagri',kisi:'zeynep'})).cagri===false);T('çağrı',(await P({is:'kapi-cagri',kisi:'alperen'})).cagri===true);T('çağrı bir kez',(await P({is:'kapi-cagri',kisi:'alperen'})).cagri===false);
gemHata=9;T('429',/hakkım dolmuş/.test(await J(`alperen/${izin}`,'ekmek ekle')));gemHata=0;a=await P({is:'kapi-al',kisi:'alperen'});T('bekle',a.l.at(-1).kip==='soz-bekle');
gem=[{yanit:'',isler:[],ara:'hava'},{yanit:'Güneşli.',isler:[]}];T('arama',await J(`alperen/${izin}`,'hava')==='Güneşli.'&&arama===1);
const fd=new FormData();fd.append('a',new File(['form sözü'],'a.txt',{type:'text/plain'}));gem=[{yanit:'ok',isler:[]}];
const fr=new Response(fd);await J(`alperen/${izin}`,Buffer.from(await fr.arrayBuffer()),{'content-type':fr.headers.get('content-type')});T('form',istemler.at(-1).includes('form sözü'));
// arka plan
gem=[{sorgular:['a','b']},{ozet:'Üç otel var.',maddeler:[{ad:'A',neden:'kedi',k:1}],emin:'orta',eminDegil:'fiyat',sonraki:'ara'}];push=0;
T('birak',(await P({is:'birak-ekle',kisi:'alperen',tur:'arastir',metin:'kedili otel bul'})).ok);
await new Promise(r=>setTimeout(r,4500));a=await P({is:'kapi-al',kisi:'alperen'});console.log(JSON.stringify(a.birak),a.kota);T('araştırma bitti',a.birak[0].durum==='bitti'&&a.birak[0].sonuc.maddeler[0].kaynak.url==='https://ornek.com/a'&&push===1);
gem=[{oldu:true,cumle:'Açıklandı.',k:1}];await P({is:'birak-ekle',kisi:'alperen',tur:'nobet',metin:'takvim açıklanınca',gun:5});await new Promise(r=>setTimeout(r,3500));a=await P({is:'kapi-al',kisi:'alperen'});T('nöbet',a.birak[0].durum==='bitti'&&push===2);
gem=[{oldu:false}];const nb=await P({is:'birak-ekle',kisi:'alperen',tur:'nobet',metin:'bilet çıkınca'});await new Promise(r=>setTimeout(r,3500));a=await P({is:'kapi-al',kisi:'alperen'});const b=a.birak.find(x=>x.id===nb.id);T('nöbet sürer',b.durum==='suruyor'&&b.sonraki>Date.now()+80000000);
T('eski işler',(await P({is:'yolla',l:[{kime:'alperen',baslik:'a',metin:'b'}]})).alan[0]===1);
await P({is:'kapi-kapat',kisi:'alperen'});T('kapandı',/geçmiyor/.test(await J(`alperen/${izin}`,'x'))&&!(await P({is:'kapi-al',kisi:'alperen'})).acik);
console.log(`${n-h}/${n}`);await mf.dispose();process.exitCode = h ? 1 : 0;
