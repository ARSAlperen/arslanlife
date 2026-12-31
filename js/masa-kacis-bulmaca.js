// Kaçış hikâyesinin 12 bulmacası. kur(rnd, adım) iki telefonda aynı soruyu üretir; html(c) role göre ekranı çizer.
// c: { q, ben, es, okur (bu telefon anlatıyor mu), okuyan, yapan, yerel, hamle(kisi), gonder(v), gec(), yanlis(mesaj), ciz() }

export function tohum(...n) {
  let a = 2166136261;
  for (const ch of n.join("|")) a = Math.imul(a ^ ch.charCodeAt(0), 16777619) >>> 0;
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.n = (m) => Math.floor(r() * m);
  r.sec = (l) => l[r.n(l.length)];
  r.kar = (l) => { const k = [...l]; for (let i = k.length - 1; i > 0; i--) { const j = r.n(i + 1); [k[i], k[j]] = [k[j], k[i]]; } return k; };
  return r;
}

const AD = { alperen: "Alperen", zeynep: "Zeynep" };
const soz = (s) => `<p class="ms-metin">${s}</p>`;
const bekle = (s) => `<div class="ms-bekle">${s}</div>`;
const sana = (s) => `<div class="ms-gorev">🤫 Yalnız sana: ${s}</div>`;
const tus = (eylem, x, yazi, ek = "") => `<button class="kc-tus ${ek}" onclick="kcYap('${eylem}'${x === "" ? "" : `,${x}`})">${yazi}</button>`;
const izgara = (n, hucreler) => `<div class="kc-izgara" style="grid-template-columns:repeat(${n},1fr)">${hucreler.join("")}</div>`;
const buyuk = (eylem, yazi) => `<button class="kk-d dolu tam" onclick="kcYap('${eylem}')">${yazi}</button>`;

const SEMBOL = ["🌙", "⭐", "☀️", "🌟", "✨", "💫", "🌜", "🌛", "🔔", "🛎️", "🗝️", "🔑", "⏰", "⏱️", "⌛", "⏳", "🐟", "🐠", "🧶", "🎈"];

// 1. Kilitli kapı: anlatan sembol sırasını görür, yapan hangi sembolün hangi rakam olduğunu.
const kapi = {
  ad: "Kilitli kadran kapısı", adim: 6, ipucu: (c) => c.okur ? "Her sembolü tarif et: rengi, şekli, neye benziyor." : "Birbirine benzeyen sembolleri tek tek sor.",
  hikaye: "Saatin kapısı kilitli. Birinizde kapıdaki semboller, ötekinde tuşların anahtarı var.", bitis: "Kapı gıcırdayarak açıldı. İçeride zifiri karanlık bir koridor var.",
  kur: (rnd, r) => { const s = rnd.kar(SEMBOL).slice(0, 10), rakam = rnd.kar([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]); return { liste: s.map((x, i) => [x, rakam[i]]), kod: Array.from({ length: 4 + Math.floor(r / 2) }, () => rnd.n(10)), s }; },
  html: (c) => {
    const { q } = c;
    if (c.okur) return sana(`Kapıda bu sıra yanıyor. Sırayla tarif et.<div class="kc-buyuk">${q.kod.map(i => q.s[i]).join(" ")}</div>`);
    const y = c.yerel.y || "";
    return sana(`Tuş anahtarı:<div class="kc-anahtar">${q.liste.map(([s, n]) => `<span>${s} = ${n}</span>`).join("")}</div>`) + `<div class="kc-buyuk">${q.kod.map((_, i) => y[i] ?? "_").join(" ")}</div>` + izgara(5, [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => tus("tus", n, n))) + tus("sil", "", "Sil", "genis");
  },
  tus: (c, n) => {
    if (c.okur) return;
    const y = (c.yerel.y || "") + n;
    c.yerel.y = y;
    if (y.length < c.q.kod.length) return c.ciz();
    const dogru = c.q.kod.map(i => c.q.liste[i][1]).join("");
    if (y === dogru) c.gec(); else c.yanlis("Kilit geri attı. Sembolleri bir daha konuşun.");
  },
  sil: (c) => { c.yerel.y = ""; c.ciz(); }
};

// 2. Karanlık labirent: anlatan haritayı görür, yürüyen yalnız bulunduğu kareyi.
function labirentKur(rnd, n) {
  const duvar = new Set(), gorulen = new Set([0]), yigin = [0];
  const komsu = (i) => [[i - n, i >= n], [i + 1, i % n < n - 1], [i + n, i < n * (n - 1)], [i - 1, i % n > 0]].filter(x => x[1]).map(x => x[0]);
  const ad = (a, b) => `${Math.min(a, b)}-${Math.max(a, b)}`;
  for (let i = 0; i < n * n; i++) for (const j of komsu(i)) duvar.add(ad(i, j));
  while (yigin.length) {
    const i = yigin[yigin.length - 1], a = komsu(i).filter(j => !gorulen.has(j));
    if (!a.length) { yigin.pop(); continue; }
    const j = rnd.sec(a);
    duvar.delete(ad(i, j)); gorulen.add(j); yigin.push(j);
  }
  return { n, duvar, ad };
}
const yurume = {
  ad: "Karanlık koridor", adim: 4, ipucu: () => "Yukarı, aşağı, sağ, sol diye tek tek söyleyin ve her adımdan sonra durun.",
  hikaye: "Işık yok. Birinizde eski bir harita var, öteki karanlıkta yürüyor. Duvara çarpan başa döner.", bitis: "Koridorun sonunda dev dişliler dönüyor.",
  kur: (rnd, r) => labirentKur(rnd, 4 + r),
  html: (c) => {
    const { q } = c, son = q.n * q.n - 1, yer = Number(c.hamle(c.yapan) || 0);
    if (c.okur) return sana("Harita. 🚶 eşin, 🚪 çıkış. Kalın çizgiler duvar.") + izgara(q.n, Array.from({ length: q.n * q.n }, (_, i) => {
      const k = [[i - q.n, "top", i >= q.n], [i + 1, "right", i % q.n < q.n - 1], [i + q.n, "bottom", i < q.n * (q.n - 1)], [i - 1, "left", i % q.n > 0]].map(([j, yon, ic]) => !ic || q.duvar.has(q.ad(i, j)) ? `border-${yon}-color:#fbbf24;` : "").join("");
      return `<div class="kc-kare" style="${k}">${i === yer ? "🚶" : i === son ? "🚪" : ""}</div>`;
    }));
    return soz("Karanlıktasın. Eşini dinle.") + `<div class="kc-buyuk">🕯️</div>` + bekle(`${Math.floor(yer / q.n) + 1}. sıra, soldan ${yer % q.n + 1}. kare. Çıkış sağ altta.`) + `<div class="kc-yon">${tus("yon", 0, "⬆️", "u")}${tus("yon", 3, "⬅️", "l")}${tus("yon", 1, "➡️", "r")}${tus("yon", 2, "⬇️", "d")}</div>`;
  },
  yon: (c, d) => {
    if (c.okur) return;
    const { q } = c, i = Number(c.hamle(c.yapan) || 0), j = [i - q.n, i + 1, i + q.n, i - 1][d], ic = [i >= q.n, i % q.n < q.n - 1, i < q.n * (q.n - 1), i % q.n > 0][d];
    if (!ic || q.duvar.has(q.ad(i, j))) return c.yanlis("Güm! Duvar. Baştan yürü.");
    if (j === q.n * q.n - 1) return c.gec();
    c.gonder(j);
  }
};

// 3. Dişliler: anlatan kuralları okur, yapan telleri görüp keser.
const RENK = [["kırmızı", "🟥"], ["mavi", "🟦"], ["sarı", "🟨"], ["yeşil", "🟩"], ["mor", "🟪"]];
const teller = {
  ad: "Dişlilerin kabloları", adim: 6, yenile: true, ipucu: () => "Kuralları yukarıdan aşağı okuyun; tutan İLK kural geçerli.",
  hikaye: "Dişliler sıkışmış. Doğru kabloyu kesmezseniz saat geri sarar. Kural kitabı birinizde, makas ötekinde.", bitis: "Dişliler döndü, sizi yukarı, kedi şehrine fırlattı.",
  kur: (rnd, r) => {
    const tel = Array.from({ length: Math.min(6, 4 + Math.floor(r / 2)) }, () => rnd.n(RENK.length)), say = (k) => tel.filter(x => x === k).length;
    const [a, b, d] = rnd.kar([0, 1, 2, 3, 4]), son = tel.length - 1;
    const kurallar = [
      [`Hiç ${RENK[a][0]} tel yoksa: baştan 2. teli kes.`, say(a) === 0, 1],
      [`Birden fazla ${RENK[b][0]} tel varsa: en alttaki ${RENK[b][0]} teli kes.`, say(b) > 1, tel.lastIndexOf(b)],
      [`En alttaki tel ${RENK[d][0]} ise: en üstteki teli kes.`, tel[son] === d, 0],
      [`Tam bir tane ${RENK[a][0]} tel varsa: ondan olanı kes.`, say(a) === 1, tel.indexOf(a)],
      ["Hiçbiri tutmuyorsa: en alttaki teli kes.", true, son]
    ];
    return { tel, kurallar, dogru: kurallar.find(k => k[1])[2] };
  },
  html: (c) => c.okur ? sana(`Kural kitabı (tutan ilk kural):<ol class="kc-liste">${c.q.kurallar.map(k => `<li>${k[0]}</li>`).join("")}</ol>`)
    : soz("Telleri yukarıdan aşağı anlat, sonra kes.") + c.q.tel.map((k, i) => tus("kes", i, `${i + 1}. ${RENK[k][1].repeat(8)} ✂️`, "genis")).join(""),
  kes: (c, i) => { if (!c.okur) (i === c.q.dogru ? c.gec() : c.yanlis("Yanlış tel! Saat geri sardı, teller değişti.")); }
};

// 4. Buz köprüsü: anlatan sağlam taşları yalnız birkaç saniye görür.
const kopru = {
  ad: "Buz köprüsü", adim: 4, ipucu: (c) => c.okur ? "Haritayı istediğin kadar yeniden açabilirsin." : "Her taştan önce sor.",
  hikaye: "Kedi şehrinin buz köprüsü. Sağlam taşları yalnız biriniz, kısa süre görebiliyor.", bitis: "Karşıya geçtiniz. Meydanda bir hırsızlık haberi konuşuluyor.",
  kur: (rnd, r) => { let x = rnd.n(4); return { yol: Array.from({ length: 5 + r }, () => (x = Math.max(0, Math.min(3, x + rnd.n(3) - 1)))) }; },
  html: (c) => {
    const { q } = c, n = Number(c.hamle(c.yapan) || 0);
    const tahta = (goster) => izgara(4, q.yol.flatMap((dogru, s) => [0, 1, 2, 3].map(k => goster ? `<div class="kc-kare ${k === dogru ? "iyi" : ""}">${s === n - 1 && k === dogru ? "🚶" : ""}</div>` : s === n ? tus("bas", k, "🧊") : `<div class="kc-kare ${s < n && k === dogru ? "iyi" : ""}">${s === n - 1 && k === dogru ? "🚶" : ""}</div>`)).reverse());
    if (c.okur) return sana("Yeşil taşlar sağlam. Aşağıdan yukarı gidiliyor. Harita 6 saniye açık kalır.") + (c.yerel.acik ? tahta(true) : buyuk("goster", "Haritayı göster")) + bekle(`Eşin ${n}/${q.yol.length}. taşta.`);
    return soz("Aşağıdan yukarı, sıradaki taşı seç.") + tahta(false);
  },
  goster: (c) => { c.yerel.acik = true; c.ciz(); const y = c.yerel; setTimeout(() => { y.acik = false; c.ciz(); }, 6000); },
  bas: (c, k) => {
    if (c.okur) return;
    const n = Number(c.hamle(c.yapan) || 0);
    if (k !== c.q.yol[n]) return c.yanlis("Çat! Buz kırıldı. Baştan.");
    if (n + 1 === c.q.yol.length) return c.gec();
    c.gonder(n + 1);
  }
};

// Ortak onay: ikisi de bir şey gönderince sonuç bakılır; ikisi aynı anda gönderirse "Kontrol et" çıkar.
function ikiliGonder(c, v) { const oteki = c.hamle(c.es); c.gonder(v); if (oteki !== undefined) c.bolum.bak(c); }
const ikiliDurum = (c) => c.hamle() === undefined ? "" : c.hamle(c.es) === undefined ? bekle(`Gönderdin. ${AD[c.es]} bekleniyor.`) : buyuk("kontrol", "Kontrol et");

// 5. Kim çaldı: ikisinde de yarım ifade var, aynı şüpheliyi seçmeleri gerekir.
const OZ = [["siyah", "beyaz", "turuncu"], ["şapkalı", "papyonlu"], ["balıklı", "yumaklı", "çanlı"]];
const hirsiz = {
  ad: "Kim çaldı?", adim: 6, yenile: true, ipucu: () => "İkinizin bütün cümlelerini tek tek okuyup olanları eleyin.",
  hikaye: "Zamanın akrebini bir kedi çalmış. Tanık ifadeleri ikinize bölünmüş.", bitis: "Hırsız itiraf etti: Ra'nın emriyle yapmış. Ra meydana kaçtı.",
  kur: (rnd) => {
    const hepsi = OZ[0].flatMap(a => OZ[1].flatMap(b => OZ[2].map(d => [a, b, d]))), h = rnd.sec(hepsi);
    const ipuclari = rnd.kar(OZ.flatMap((l, i) => l.filter(x => x !== h[i]).map(x => i < 2 ? `Hırsız ${x} değildi.` : `Hırsız ${x} olan değildi.`)));
    return { hepsi, dogru: hepsi.findIndex(x => x.join() === h.join()), ipuclari };
  },
  html: (c) => {
    const benim = c.q.ipuclari.filter((_, i) => i % 2 === (c.ben === "alperen" ? 0 : 1));
    return sana(`Senin ifadelerin:<br>${benim.join("<br>")}`) + soz("Anlaşın ve ikiniz de aynı kediye dokunun.") + izgara(2, c.q.hepsi.map((k, i) => tus("sec", i, `${{ siyah: "🐈‍⬛", beyaz: "🐈", turuncu: "🦁" }[k[0]]} ${k.join(", ")}`, c.hamle() === i ? "secili kucuk" : "kucuk"))) + ikiliDurum(c);
  },
  sec: (c, i) => ikiliGonder(c, i),
  bak: (c) => { const a = c.hamle("alperen"), z = c.hamle("zeynep"); if (a === undefined || z === undefined) return; if (a === c.q.dogru && z === c.q.dogru) c.gec(); else c.yanlis("Yanlış kedi! Yeni bir hırsızlık oldu."); },
  kontrol: (c) => c.bolum.bak(c)
};

// 6. Ra'yı yakala: birine satır, ötekine sütun ipucu.
const HAYVAN = ["🐟", "🧶", "🐭", "🥛", "🎁", "🕯️", "🍰", "🔔", "🎈", "🧀", "🪶", "🎩", "🌵", "🍋", "⚽", "🎻"];
const yakala = {
  ad: "Ra'yı yakala", adim: 6, yenile: true, ipucu: () => "Biri sırayı, öteki sütunu biliyor. Eşyaların yerini birbirinize sorun: ekranlarınız karışık sıralı.",
  hikaye: "Ra meydanda saklanıyor. İkiniz de meydanı farklı dizilmiş görüyorsunuz; yalnız eşyalar aynı.", bitis: "Yakaladınız! Ama Ra bir balonla gökyüzüne kaçtı.",
  kur: (rnd, r) => {
    const n = r < 3 ? 3 : 4, e = rnd.kar(HAYVAN).slice(0, n * n), h = rnd.n(n * n), x = h % n, y = Math.floor(h / n);
    const sira = rnd.sec(e.filter((_, i) => Math.floor(i / n) === y && i !== h)), sutun = rnd.sec(e.filter((_, i) => i % n === x && i !== h));
    return { n, e, dogru: e[h], sira, sutun, duzen: { alperen: rnd.kar(e), zeynep: rnd.kar(e) } };
  },
  html: (c) => {
    const { q } = c, satirci = c.okur;
    // Asıl meydanı anlatan telefon ipucunun yanında yarısını görür: biri sıraları, öteki sütunları.
    const gruplar = Array.from({ length: q.n }, (_, i) => q.e.filter((_, j) => (satirci ? Math.floor(j / q.n) : j % q.n) === i));
    const karisik = gruplar.map((g, i) => [...g].sort((a, b) => q.duzen[c.ben].indexOf(a) - q.duzen[c.ben].indexOf(b)).join(" ")).map((x, i) => `${i + 1}. ${satirci ? "sıra" : "sütun"}: ${x}`);
    return sana(`Ra, <b>${satirci ? q.sira : q.sutun}</b> ile aynı ${satirci ? "sırada" : "sütunda"}.<br>Meydanın ${satirci ? "sıraları" : "sütunları"}:<br>${karisik.join("<br>")}`) + soz("Konuşup ikiniz de Ra'nın saklandığı eşyaya dokunun.") + izgara(q.n, q.duzen[c.ben].map((s, i) => tus("sec", i, s, c.hamle() === s ? "secili" : ""))) + ikiliDurum(c);
  },
  sec: (c, i) => ikiliGonder(c, c.q.duzen[c.ben][i]),
  bak: (c) => { const a = c.hamle("alperen"), z = c.hamle("zeynep"); if (a === undefined || z === undefined) return; if (a === c.q.dogru && z === c.q.dogru) c.gec(); else c.yanlis("Ra kaçtı! Yeni yere saklandı."); },
  kontrol: (c) => c.bolum.bak(c)
};

// 7. Radyo: herkes ötekinin frekansını bilmece olarak görür.
const radyo = {
  ad: "Gökyüzü radyosu", adim: 5, ipucu: () => "Bilmeceyi değil, sonucu da söyleyebilirsin.",
  hikaye: "Balonun yerini radyodan bulacaksınız. Herkes ötekinin düğmelerinin ayarını biliyor. Aynı yayına girin.", bitis: "Yayın açıldı: balon yıldızların arasında.",
  kur: (rnd, r) => {
    const biri = () => Array.from({ length: 3 }, () => { const s = rnd.n(10); if (r < 1) return [s, String(s)]; const k = 1 + rnd.n(8); if (r < 3) return [s, rnd() < 0.5 ? `${s + k} eksi ${k}` : `${s} artı ${k} eksi ${k}`]; return [s, s % 2 === 0 && s ? `${s / 2} çarpı 2` : `${s + k} eksi ${k}`]; });
    return { alperen: biri(), zeynep: biri() };
  },
  html: (c) => {
    const ayar = (c.yerel.a ||= [0, 0, 0]);
    return sana(`${AD[c.es]} için ayar: <b>${c.q[c.es].map((x, i) => `${i + 1}. düğme ${x[1]}`).join(" · ")}</b>`) + soz("Kendi düğmelerini eşinin söylediğine getir.") + izgara(3, ayar.map((v, i) => tus("cevir", `${i},1`, "▲")).concat(ayar.map(v => `<div class="kc-kare kc-rakam">${v}</div>`), ayar.map((v, i) => tus("cevir", `${i},-1`, "▼")))) + buyuk("yayin", "Yayını aç") + ikiliDurum(c);
  },
  cevir: (c, i, d) => { const a = (c.yerel.a ||= [0, 0, 0]); a[i] = (a[i] + d + 10) % 10; c.ciz(); },
  yayin: (c) => ikiliGonder(c, (c.yerel.a || [0, 0, 0]).join("")),
  bak: (c) => { const d = (k) => c.q[k].map(x => x[0]).join(""), a = c.hamle("alperen"), z = c.hamle("zeynep"); if (a === undefined || z === undefined) return; if (a === d("alperen") && z === d("zeynep")) c.gec(); else c.yanlis(a === d("alperen") ? "Zeynep'in düğmeleri cızırdıyor." : z === d("zeynep") ? "Alperen'in düğmeleri cızırdıyor." : "İki radyo da cızırdıyor."); },
  kontrol: (c) => c.bolum.bak(c)
};

// 8. Takımyıldız: sırayı biri kısa süre görür, öteki basar.
const yildiz = {
  ad: "Takımyıldız", adim: 6, yenile: true, ipucu: () => "Üçer üçer ezberleyip söyleyin.",
  hikaye: "Yıldızlar sırayla yanınca köprü kurulur. Sırayı biriniz görür, öteki yakar.", bitis: "Yıldız köprüsü kuruldu. Karşıda bir mozaik duvar parlıyor.",
  kur: (rnd, r) => ({ sira: Array.from({ length: 4 + r }, () => rnd.n(9)), sem: rnd.kar(SEMBOL).slice(0, 9), tahta: rnd.kar([0, 1, 2, 3, 4, 5, 6, 7, 8]) }),
  html: (c) => {
    const { q } = c;
    if (c.okur) return sana("Sıra 6 saniye görünür. Gerekirse yeniden aç.") + (c.yerel.acik ? `<div class="kc-buyuk">${q.sira.map(i => q.sem[i]).join(" ")}</div>` : buyuk("goster", "Sırayı göster"));
    const b = c.yerel.b || [];
    return soz(`Eşinin söylediği sırayla dokun. ${b.length}/${q.sira.length}`) + izgara(3, q.tahta.map(i => tus("yak", i, q.sem[i])));
  },
  goster: (c) => { c.yerel.acik = true; c.ciz(); const y = c.yerel; setTimeout(() => { y.acik = false; c.ciz(); }, 6000); },
  yak: (c, i) => {
    if (c.okur) return;
    const b = (c.yerel.b ||= []);
    if (c.q.sira[b.length] !== i) return c.yanlis("Yıldızlar söndü. Yeni bir sıra belirdi.");
    b.push(i);
    if (b.length === c.q.sira.length) c.gec(); else c.ciz();
  }
};

// 9. Mozaik: biri deseni görür, öteki boyar.
const mozaik = {
  ad: "Mozaik duvar", adim: 5, ipucu: () => "Sıra sıra anlatın: birinci sıra, soldan ikinci ve dördüncü gibi.",
  hikaye: "Duvardaki deseni aynen yaparsanız geçit açılır.", bitis: "Geçit açıldı. İçeride yalnız kedice konuşulan bir kütüphane var.",
  kur: (rnd, r) => { const n = r < 1 ? 4 : r < 4 ? 5 : 6; return { n, renk: r < 2 ? 2 : 3, d: Array.from({ length: n * n }, () => rnd.n(r < 2 ? 2 : 3)) }; },
  html: (c) => {
    const { q } = c, renk = ["⬛", "🟨", "🟪"];
    if (c.okur) return sana("Bu deseni tarif et.") + izgara(q.n, q.d.map(v => `<div class="kc-kare">${renk[v]}</div>`));
    const b = (c.yerel.d ||= Array(q.n * q.n).fill(0));
    return soz("Dokundukça renk değişir.") + izgara(q.n, b.map((v, i) => tus("boya", i, renk[v]))) + buyuk("bitir", "Bitti");
  },
  boya: (c, i) => { if (c.okur) return; const b = (c.yerel.d ||= Array(c.q.n * c.q.n).fill(0)); b[i] = (b[i] + 1) % c.q.renk; c.ciz(); },
  bitir: (c) => { if (c.okur) return; const b = c.yerel.d || [], yanlis = c.q.d.filter((v, i) => v !== (b[i] || 0)).length; if (!yanlis) return c.gec(); c.yanlis(`${yanlis} kare yanlış. Baştan boyayın.`); }
};

// 10. Kedi dili: sözlük birinde, cümle ötekinde.
const KEDI = ["mırnav", "prrt", "miyu", "hırr", "nyaa", "mrrp", "fıss", "mav", "purr", "mik"];
const SAYI = ["bir", "iki", "üç", "dört"];
const dil = {
  ad: "Kedice kütüphane", adim: 6, yenile: true, ipucu: () => "Cümledeki her kelimeyi heceleyerek oku, sözlükten tek tek bulsun.",
  hikaye: "Kapı kedice bir emir veriyor. Cümle birinizde, sözlük ötekinde. Yüksek sesle ve kedi gibi okuyun.", bitis: "Kütüphaneci kedi etkilendi ve size kulenin terazisini gösterdi.",
  kur: (rnd, r) => {
    const esya = rnd.kar(HAYVAN).slice(0, 6), k = rnd.kar(KEDI), adet = r < 2 ? 1 : r < 4 ? 2 : 3;
    const sec = rnd.kar(esya.map((_, i) => i)).slice(0, adet).map(e => ({ e, n: 1 + rnd.n(r < 1 ? 2 : 3) }));
    return { esya, sec, soz: esya.map((_, i) => k[i]), sayi: k.slice(6, 9) };
  },
  html: (c) => {
    const { q } = c;
    if (c.okur) return sana(`Sözlük:<div class="kc-anahtar">${q.esya.map((e, i) => `<span>${q.soz[i]} = ${e}</span>`).join("")}${q.sayi.map((s, i) => `<span>${s} = ${SAYI[i]} kere</span>`).join("")}</div>`);
    const b = c.yerel.b || [];
    return sana(`Kapının emri:<div class="kc-buyuk">${q.sec.map(x => `${q.sayi[x.n - 1]} ${q.soz[x.e]}`).join(", sonra ")}</div>`) + bekle(`Dokunduklarım: ${b.map(i => q.esya[i]).join(" ")}`) + izgara(3, q.esya.map((e, i) => tus("dokun", i, e))) + buyuk("soyle", "Kapıya söyle");
  },
  dokun: (c, i) => { if (c.okur) return; (c.yerel.b ||= []).push(i); c.ciz(); },
  soyle: (c) => { if (c.okur) return; const dogru = c.q.sec.flatMap(x => Array(x.n).fill(x.e)).join(); if ((c.yerel.b || []).join() === dogru) c.gec(); else c.yanlis("Kapı tısladı. Yeni emir verdi."); }
};

// 11. Terazi: kendi taşlarının ağırlığını yalnız eşin görür.
const terazi = {
  ad: "Zaman terazisi", adim: 5, ipucu: () => "Önce eşine bütün taşlarının ağırlığını söylet ve not et.",
  hikaye: "Kulenin kapısı iki kefeli bir terazi. Hedefini sen bilirsin, taşlarının ağırlığını eşin.", bitis: "Terazi dengelendi. Kulenin tepesindesiniz. Ra orada.",
  kur: (rnd, r) => {
    const biri = () => { const a = rnd.kar(Array.from({ length: 9 + r * 3 }, (_, i) => i + 1)).slice(0, 5); return { a, hedef: rnd.kar(a).slice(0, r < 2 ? 2 : 3).reduce((t, x) => t + x, 0), s: rnd.kar(SEMBOL).slice(0, 5) }; };
    return { alperen: biri(), zeynep: biri() };
  },
  html: (c) => {
    const ben = c.q[c.ben], es = c.q[c.es], s = (c.yerel.s ||= []);
    return sana(`Senin hedefin: <b>${ben.hedef}</b><br>${AD[c.es]} taşları: ${es.s.map((x, i) => `${x}=${es.a[i]}`).join("  ")}`) + soz("Kefene hedefin kadar ağırlık koy.") + izgara(5, ben.s.map((x, i) => tus("koy", i, x, s.includes(i) ? "secili" : ""))) + buyuk("tart", "Tart") + ikiliDurum(c);
  },
  koy: (c, i) => { const s = (c.yerel.s ||= []), j = s.indexOf(i); if (j < 0) s.push(i); else s.splice(j, 1); c.ciz(); },
  tart: (c) => ikiliGonder(c, (c.yerel.s || []).reduce((t, i) => t + c.q[c.ben].a[i], 0)),
  bak: (c) => { const a = c.hamle("alperen"), z = c.hamle("zeynep"); if (a === undefined || z === undefined) return; if (a === c.q.alperen.hedef && z === c.q.zeynep.hedef) c.gec(); else c.yanlis("Terazi devrildi. Bir daha tartın."); },
  kontrol: (c) => c.bolum.bak(c)
};

// 12. Final: önceki mekaniklerin en zor hâlleri arka arkaya.
const SON = [[kapi, 5], [teller, 5], [yurume, 3], [yildiz, 3], [hirsiz, 5], [yakala, 5]];
const final = {
  ad: "Final: kulenin tepesi", adim: SON.length, yenile: true, ipucu: (c) => SON[c.p.r][0].ipucu(c),
  hikaye: "Ra son altı kilidi arka arkaya kurdu. Bildiğiniz her şeyin en zoru.", bitis: "Son kilit açıldı. Ra zamanı patisinden bıraktı.",
  kur: (rnd, r, p) => SON[r][0].kur(tohum(p.o, "son", r, SON[r][0].yenile ? p.d : 0), SON[r][1]),
  html: (c) => SON[c.p.r][0].html({ ...c, bolum: SON[c.p.r][0] })
};
for (const ad of ["tus", "sil", "kes", "yon", "goster", "yak", "sec", "kontrol"]) final[ad] = (c, ...x) => SON[c.p.r][0][ad]?.({ ...c, bolum: SON[c.p.r][0] }, ...x);

const dunya = (ad, l) => l.map(b => Object.assign(b, { dunya: ad }));
export const BOLUMLER = [
  ...dunya("⚙️ Saatin içi", [kapi, yurume, teller]),
  ...dunya("🐈 Kedi şehri", [kopru, hirsiz, yakala]),
  ...dunya("🎈 Buzlu gökyüzü", [radyo, yildiz, mozaik]),
  ...dunya("🗼 Saat kulesi", [dil, terazi, final])
];
