// Son Nöbet: iki telefon arasındaki bağlantı. Önce doğrudan (WebRTC); kurulamazsa bulut üzerinden yavaş yedek.
// Bulutta yalnız rooms/{oda}/radar/nobet_* belgeleri kullanılır.
const STUN = [{ urls: "stun:stun.l.google.com:19302" }];
const DOGRUDAN_BEKLE = 12000, YEDEK_ARALIK = 300;

export function baglan({ ben, es, bulut, mesaj, durum }) {
  if (!bulut) { durum("yok"); return { gonder() {}, kapat() {} }; }
  const { db, sdk, room } = bulut;
  const belge = (ad) => sdk.doc(db, "rooms", room, "radar", ad);
  const sinyal = belge("nobet_sinyal");
  const arayan = ben === "alperen"; // bağlantıyı hep aynı telefon başlatır
  let pc = null, kanal = null, kapali = false, istek = "", sonYedek = 0, yedekAcik = false, sonIz = "", sonEs = 0;
  const benimNo = Math.random().toString(36).slice(2, 10);
  const basla = Date.now();
  const yaz = (veri) => sdk.setDoc(sinyal, veri, { merge: true }).catch((e) => console.warn("Nöbet sinyali yazılamadı:", e?.code || e));
  const dogrudan = () => kanal?.readyState === "open";
  const bildir = () => durum(dogrudan() ? "dogrudan" : Date.now() - sonEs < 4000 ? "yedek" : "bekliyor");

  function kanalKur(k) {
    kanal = k;
    k.onopen = bildir;
    k.onclose = () => { bildir(); if (!kapali && !arayan) ara(); };
    k.onmessage = (e) => { try { sonEs = Date.now(); mesaj(JSON.parse(e.data)); } catch {} };
  }
  function yeniPc() {
    pc?.close();
    pc = new RTCPeerConnection({ iceServers: STUN });
    return pc;
  }
  // Aday adresler toplanıp tek seferde yazılır: bağlantı başına yalnız iki bulut yazımı.
  const topla = (p) => new Promise((ok) => {
    if (p.iceGatheringState === "complete") return ok();
    const bit = () => { if (p.iceGatheringState === "complete") ok(); };
    p.addEventListener("icegatheringstatechange", bit);
    setTimeout(ok, 2500);
  });
  async function teklifEt(no) {
    try {
      const p = yeniPc();
      kanalKur(p.createDataChannel("nobet", { ordered: false, maxRetransmits: 0 }));
      await p.setLocalDescription(await p.createOffer());
      await topla(p);
      if (pc === p) yaz({ teklif: { no, sdp: p.localDescription.sdp } });
    } catch (e) { console.warn("Doğrudan bağlantı kurulamadı:", e); }
  }
  async function cevapla(t) {
    try {
      const p = yeniPc();
      p.ondatachannel = (e) => kanalKur(e.channel);
      await p.setRemoteDescription({ type: "offer", sdp: t.sdp });
      await p.setLocalDescription(await p.createAnswer());
      await topla(p);
      if (pc === p) yaz({ cevap: { no: t.no, sdp: p.localDescription.sdp } });
    } catch (e) { console.warn("Doğrudan bağlantı kurulamadı:", e); }
  }
  // Arayan olmayan telefon "hazırım" der; arayan her yeni "hazır" için yeni teklif yazar.
  function ara() { istek = benimNo + "-" + Date.now(); yaz({ hazir: { no: istek, t: Date.now() } }); }

  const dinleSinyal = typeof RTCPeerConnection === "undefined" ? () => {} : sdk.onSnapshot(sinyal, (s) => {
    const v = s.data() || {};
    if (kapali || dogrudan()) return;
    if (arayan) {
      if (v.hazir && v.hazir.no !== istek && Date.now() - v.hazir.t < 120000) { istek = v.hazir.no; teklifEt(istek); }
      if (v.cevap && v.cevap.no === istek && pc?.signalingState === "have-local-offer") pc.setRemoteDescription({ type: "answer", sdp: v.cevap.sdp }).catch(() => {});
    } else if (v.teklif && v.teklif.no === istek && pc?.remoteDescription?.sdp !== v.teklif.sdp) cevapla(v.teklif);
  }, () => {});
  if (!arayan) ara();

  const dinleYedek = sdk.onSnapshot(belge(`nobet_durum_${es}`), (s) => {
    const v = s.data();
    if (!v || kapali || dogrudan() || Date.now() - v.an > 15000) return;
    sonEs = Date.now();
    try { mesaj(JSON.parse(v.m)); } catch {}
  }, () => {});

  const nabiz = setInterval(() => {
    bildir();
    if (!dogrudan() && Date.now() - basla > DOGRUDAN_BEKLE) yedekAcik = true;
    if (!arayan && !dogrudan() && Date.now() - Number(istek.split("-")[1] || 0) > 20000) ara();
  }, 1000);

  return {
    gonder(m) {
      if (kapali) return;
      const metin = JSON.stringify(m);
      if (dogrudan()) { try { kanal.send(metin); } catch {} return; }
      const simdi = Date.now();
      // Yedek yol: yalnız değişince ya da 3 saniyede bir yazar (günlük ücretsiz yazma hakkı korunur).
      if (!yedekAcik || simdi - sonYedek < YEDEK_ARALIK || (metin === sonIz && simdi - sonYedek < 3000)) return;
      sonYedek = simdi; sonIz = metin;
      sdk.setDoc(belge(`nobet_durum_${ben}`), { m: metin, an: simdi }).catch(() => {});
    },
    kapat() {
      kapali = true;
      clearInterval(nabiz);
      dinleSinyal(); dinleYedek();
      kanal?.close(); pc?.close();
    }
  };
}
