// ================= HAREKET ANLATIMI: "Nasıl yapılır?" =================
// Her hareketin iki karesi (başlangıç ve bitiş) sırayla gösterilir, altında kısa püf noktaları durur.
// Fotoğraflar free-exercise-db deposundan sabit bir sürümle okunur; bizim depoya kopyalanmaz.
// Telefon gördüğü fotoğrafı saklar (sw.js, "arslanlife-hareket").
import { escapeHtml } from "./state.js?v=9.78.4";
import { recordAppError } from "./diagnostics.js?v=9.78.4";
import { exerciseKey } from "./antrenor.js?v=9.78.4";

const KOK = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/a304abf2afcf2d2e89db658431f2a1ae52b5ebf1/exercises/";
const kare = (id, n) => `${KOK}${encodeURIComponent(id)}/${n}.jpg`;

// p: [fotoğraf kimliği ("" ise yok), parça adı]. ip: püf noktaları. not: fotoğraf birebir değilse farkı.
const tek = (id, ip, not = "") => ({ p: [[id, ""]], ip, not });
const HAM = {
  // İtiş
  "Incline Dumbbell Press (30°)": tek("Incline_Dumbbell_Press", "Sehpa 30°. Kürekleri geriye sabitle, dirsekler gövdeye 45°. Kontrollü indir, yukarıda kilitlemeden it."),
  "Incline Barbell Press": tek("Barbell_Incline_Bench_Press_-_Medium_Grip", "Barı üst göğse indir, ayaklar yerde sağlam, dirsekler 45°."),
  "Incline Machine Chest Press": tek("Leverage_Incline_Chest_Press", "Tutamaklar üst göğüs hizasında. Sırtını yastıktan ayırmadan it."),
  "Flat Barbell / Machine Chest Press": tek("Barbell_Bench_Press_-_Medium_Grip", "Kürekler geride, barı göğsün ortasına indir, ayaklarla yeri it."),
  "Flat Dumbbell Bench Press": tek("Dumbbell_Bench_Press", "Dambılları göğüs hizasına indir, yukarıda çarpıştırma."),
  "Chest Press Machine": tek("Machine_Bench_Press", "Koltuğu tutamak göğüs ortasına gelecek gibi ayarla. Omuzları öne kaçırma."),
  "Chest Press Machine (Nötr Tutuş)": tek("Leverage_Chest_Press", "Avuçlar birbirine baksın, sırt yastıkta, dirsekler gövdeye yakın."),
  "Cable Chest Press": tek("Cable_Chest_Press", "Göğüs hizasından ileri it, yavaş geri al."),
  "Incline Push-Up": tek("Incline_Push-Up", "Eller yüksek yerde, vücut baştan topuğa düz."),
  "Dumbbell Neutral-Grip Press": tek("Dumbbell_Bench_Press", "Avuçlar birbirine baksın, dirsekler gövdeye yakın.", "Fotoğrafta avuçlar ileri bakıyor."),
  "Floor Press (nötr tutuş)": tek("Dumbbell_Floor_Press", "Yerde yat, dirsek yere hafifçe değince geri it."),
  "Seated Dumbbell / Machine Shoulder Press": tek("Dumbbell_Shoulder_Press", "Sırt dik ve dayalı, beli boşluk yapma. Dambıllar kulak hizasından yukarı."),
  "Machine Shoulder Press": tek("Machine_Shoulder_Military_Press", "Koltuğu tutamak omuz hizasında olacak gibi ayarla."),
  "Arnold Press": tek("Arnold_Dumbbell_Press", "Avuçlar sana bakarak başla, iterken dışa çevir."),
  "Pec Deck / Cable Chest Fly": tek("Butterfly", "Dirsekler hafif bükük kalsın. Göğsü sıkarak kapat, yavaş aç."),
  "Pec Deck Fly": tek("Butterfly", "Dirsekler hafif bükük. Göğsü sıkarak kapat, yavaş aç."),
  "Seated Cable Fly": tek("Butterfly", "Geniş bir yayla önde birleştir, dirsek açısı değişmesin.", "Fotoğraf pec deck makinesi, hareket aynı yayı çizer."),
  "Dumbbell Chest Fly": tek("Dumbbell_Flyes", "Dirsekler hafif bükük, omuz rahat ettiği kadar in."),
  "Incline Dumbbell Fly": tek("Incline_Dumbbell_Flyes", "Eğik sehpada geniş yay, dipte zorlamadan dur."),
  "Low-to-High Cable Fly (Üst Göğüs)": tek("Low_Cable_Crossover", "Makaralar altta. Aşağıdan yukarı, göğüs hizasının üstünde birleştir."),
  "Incline Machine Chest Press / Dips": { p: [["Leverage_Incline_Chest_Press", "Eğimli makine"], ["Dips_-_Chest_Version", "Dips"]], ip: "Makinede sırt yastıkta. Dips'te gövdeyi hafif öne eğ, omuz rahatsız olacak kadar inme." },
  "Weighted / Assisted Dips": tek("Dips_-_Chest_Version", "Gövde hafif öne, dirsek 90° olunca geri it."),
  "Machine Dips": tek("Dip_Machine", "Omuzlar aşağıda, dirsekler geride, tam açana kadar it."),
  "Smith Machine Incline Press": tek("Smith_Machine_Incline_Bench_Press", "Barı üst göğse indir, dirsekler 45°."),
  // Omuz
  "Cable Lateral Raise": tek("Standing_Low-Pulley_Deltoid_Raise", "Kolu omuz hizasına kadar yana aç. Gövdeyi sallama, dirsek hafif bükük."),
  "Dumbbell Lateral Raise": tek("Side_Lateral_Raise", "Dirsekle kaldır, omuz hizasında dur, yavaş indir."),
  "Machine Lateral Raise": tek("Side_Lateral_Raise", "Yastıklar dirseğin üstünde. Omuzları kulağa kaldırmadan yana aç.", "Fotoğraf dambılla, kol yolu aynı."),
  "Dumbbell / Machine Lateral Raise": tek("Side_Lateral_Raise", "Dirsekle kaldır, omuz hizasında dur, yavaş indir."),
  "Lean-Away Cable Lateral Raise": tek("Standing_Low-Pulley_Deltoid_Raise", "Direğe tutunup dışa yaslan, kolu yana aç.", "Fotoğrafta dik duruyor, sen yana yaslan."),
  "Reverse Pec Deck / Cable Rear Delt Fly": tek("Reverse_Machine_Flyes", "Göğüs yastıkta, kolları geriye aç. Kürekleri aşırı sıkma, arka omuz çalışsın."),
  "Seated Cable Rear Delt Fly": tek("Cable_Rear_Delt_Fly", "Kabloları çapraz tut, dirsek açısını bozmadan yana geriye aç.", "Fotoğraf ayakta, sen oturarak yap."),
  "High-Cable Cross Rear Delt": tek("Cable_Rear_Delt_Fly", "Üst makaraları çapraz tut, kolları yana geriye aç."),
  "Face Pull (Dış Rotasyonlu)": tek("Face_Pull", "Halatı yüzüne çek, dirsekler yüksek, sonunda elleri geriye çevir."),
  "Seated Cable Face Pull": tek("Face_Pull", "Halatı alnına doğru çek, elleri iki yana ayır.", "Fotoğraf ayakta, sen oturarak yap."),
  "Band Pull-Apart": tek("Band_Pull_Apart", "Kollar düz, lastiği göğse kadar iki yana aç, yavaş dön."),
  "Cable External Rotation": tek("External_Rotation_with_Cable", "Dirsek gövdeye yapışık 90°. Yalnız ön kol dışa döner, hafif ağırlık."),
  "Band External Rotation": tek("External_Rotation_with_Band", "Dirsek gövdede 90°, lastiği yavaşça dışa aç."),
  // Sırt
  "Lat Pulldown (Geniş / Omuz Genişliği)": tek("Wide-Grip_Lat_Pulldown", "Göğsü kaldır, dirsekleri aşağı cebine çek. Barı üst göğse, enseye değil."),
  "Neutral-Grip Lat Pulldown": tek("V-Bar_Pulldown", "Avuçlar birbirine baksın, dirsekleri aşağı çek, geriye fazla yatma."),
  "Close-Grip Neutral Lat Pulldown": tek("V-Bar_Pulldown", "Dar nötr tutuş, göğse çek, yukarıda tam uza."),
  "Close-Grip Lat Pulldown (V-Bar)": tek("V-Bar_Pulldown", "V barı üst göğse çek, omuzlar aşağıda kalsın."),
  "Underhand Lat Pulldown": tek("Underhand_Cable_Pulldowns", "Avuçlar sana baksın, dirsekleri gövdenin yanından indir."),
  "Single-Arm Cable Pulldown": tek("One_Arm_Lat_Pulldown", "Tek kolla dirseği kalçaya doğru çek, gövdeyi döndürme."),
  "Pull-Up / Nötr Dar Lat Pulldown": { p: [["Pullups", "Barfiks"], ["V-Bar_Pulldown", "Dar lat pulldown"]], ip: "Önce kürekleri aşağı çek, sonra dirsekleri bük. Sallanma." },
  "Assisted Pull-Up (Barfiks)": tek("Band_Assisted_Pull-Up", "Çene barın üstüne, aşağıda kollar tam uzasın.", "Fotoğraf lastikli. Makinede dizlerini desteğe koy."),
  "Seated Cable Row (Geniş, Gövde Dik)": tek("Seated_Cable_Rows", "Gövde dik, barı karna çek, dirsekler geriye. Belden sallanma.", "Fotoğrafta dar tutacak, sen geniş barla tut."),
  "Seated Cable Row (V-Bar)": tek("Seated_Cable_Rows", "Göğüs dik, tutacağı göbeğe çek, önde kürekleri aç."),
  "Seated Diverging Row Machine": tek("Leverage_Iso_Row", "Göğüs yastıkta, dirsekleri geriye çek."),
  "Seated Row Machine": tek("Leverage_Iso_Row", "Göğüs yastıkta, dirsekleri geriye çek, yavaş bırak."),
  "Chest-Supported Row Machine": tek("Leverage_Iso_Row", "Göğsü yastıktan ayırma, dirsekle çek."),
  "Single-Arm Seated Cable Row (Alt Lat)": tek("Seated_One-arm_Cable_Pulley_Rows", "Dirseği gövdenin dibinden kalçaya çek, omuzu öne uzatıp ger."),
  "3 Nokta Sehpa Destekli Tek Kol DB Row": tek("One-Arm_Dumbbell_Row", "Bir diz ve el sehpada, sırt düz. Dambılı kalçaya doğru çek."),
  "Single-Arm Cable High-to-Low Row": tek("Kneeling_Single-Arm_High_Pulley_Row", "Yukarıdan aşağı, dirseği kalçaya çek."),
  "Straight-Arm Cable Pulldown": tek("Straight-Arm_Pulldown", "Kollar neredeyse düz, barı uyluğa indir. Sırtla it, triceps'le değil."),
  "Rope Straight-Arm Pulldown": tek("Rope_Straight-Arm_Pulldown", "Hafif öne eğil, halatı kalçanın yanına indir."),
  "Pullover Machine": tek("Straight-Arm_Dumbbell_Pullover", "Dirsekler yastıkta, kolları baş üstünden karna doğru indir.", "Fotoğraf dambıllı pullover, kol yolu aynı."),
  // Kol
  "Overhead Cable Triceps Extension": tek("Cable_Rope_Overhead_Triceps_Extension", "Dirsekler başın yanında sabit, yalnız ön kol açılır."),
  "Overhead Dumbbell Extension": tek("Standing_Dumbbell_Triceps_Extension", "Dambıl ensenin arkasına iner, dirsekler yukarıyı göstersin."),
  "Triceps Rope Pushdown": tek("Triceps_Pushdown_-_Rope_Attachment", "Dirsek gövdede sabit, aşağıda halatı iki yana ayır."),
  "Cable Pushdown (halat)": tek("Triceps_Pushdown_-_Rope_Attachment", "Dirsek gövdede sabit, aşağıda halatı iki yana ayır."),
  "Straight-Bar Pushdown": tek("Triceps_Pushdown", "Dirsekler sabit, bilek düz, tam aç."),
  "V-Bar Triceps Pushdown": tek("Triceps_Pushdown_-_V-Bar_Attachment", "Dirsekler sabit, aşağıda bir an sık."),
  "EZ-Bar / Dumbbell Skullcrusher": tek("EZ-Bar_Skullcrusher", "Üst kol sabit, barı alnın biraz gerisine indir."),
  "EZ-Bar / Preacher Curl": { p: [["EZ-Bar_Curl", "EZ-Bar curl"], ["Preacher_Curl", "Preacher curl"]], ip: "Dirsek yerinde kalsın, yavaş indir, gövdeyi sallama." },
  "Machine Preacher Curl": tek("Machine_Preacher_Curls", "Üst kol yastıkta, altta dirseği sertçe kilitleme."),
  "Cable EZ-Bar Curl": tek("Standing_Biceps_Cable_Curl", "Dirsekler gövdede, barı omuza doğru kaldır."),
  "Cable Biceps Curl": tek("Standing_Biceps_Cable_Curl", "Dirsekler gövdede, yavaş indir."),
  "Machine Biceps Curl": tek("Machine_Bicep_Curl", "Dirsek makinenin eksenine gelsin, tam aralıkta çalış."),
  "Incline Dumbbell Curl": tek("Incline_Dumbbell_Curl", "Eğik sehpada kollar arkada sarksın, dirsekleri öne getirme."),
  "Bayesian Cable Curl": tek("Standing_One-Arm_Cable_Curl", "Makaraya sırtını dön, kol gövdenin biraz gerisinde başlasın.", "Fotoğrafta yüzü makineye dönük, sen sırtını dön."),
  "Seated Alternating DB Curl": tek("Seated_Dumbbell_Curl", "Sırayla kaldır, yukarıda avuç tavana dönsün."),
  "Cable Rope Hammer Curl": tek("Cable_Hammer_Curls_-_Rope_Attachment", "Avuçlar birbirine bakar, dirsekler sabit."),
  "Dumbbell Hammer Curl": tek("Hammer_Curls", "Avuçlar birbirine bakar, sallanmadan kaldır."),
  "Cross-Body Hammer Curl": tek("Cross_Body_Hammer_Curl", "Dambılı karşı omuza doğru çapraz kaldır."),
  // Bacak, kalça, karın
  "Leg Press": tek("Leg_Press", "Ayaklar omuz genişliğinde, bel yastıktan kalkmasın, dizi kilitleme."),
  "Leg Press (Dar Duruş)": tek("Narrow_Stance_Leg_Press", "Ayaklar yakın, dizler parmak yönünde, kilitleme."),
  "Hack Squat Machine": tek("Hack_Squat", "Sırt yastıkta, topuktan it."),
  "Pendulum Squat Machine": tek("Hack_Squat", "Sırt yastıkta, kontrollü in, topuktan it.", "Fotoğraf hack squat, hareket benzer."),
  "Smith Machine Squat": tek("Smith_Machine_Squat", "Ayaklar barın biraz önünde, dizler parmak yönünde."),
  "Goblet Squat": tek("Goblet_Squat", "Dambılı göğse yapıştır, göğüs dik, topuklar yerde."),
  "Dumbbell Split Squat": tek("Split_Squat_with_Dumbbells", "Bir ayak önde, dik in, arka diz yere yaklaşsın."),
  "Hip Thrust Machine": tek("Barbell_Hip_Thrust", "Topuktan it, yukarıda kalçayı sık, beli kavislendirme.", "Fotoğraf barla, makinede hareket aynı."),
  "Smith Machine Hip Thrust": tek("Barbell_Hip_Thrust", "Sırt sehpada, yukarıda kalçayı sık.", "Fotoğraf serbest barla."),
  "Glute Bridge (Dambıl)": tek("Barbell_Glute_Bridge", "Dambıl kasıkta, kalçayı yukarı it ve sık.", "Fotoğraf barla."),
  "Cable Pull-Through": tek("Pull_Through", "Kalçadan katlan, sırt düz, kalçayı öne sürerek doğrul."),
  "Dumbbell Romanian Deadlift": tek("Stiff-Legged_Dumbbell_Deadlift", "Dizler hafif bükük, kalçayı geriye it, sırt düz, dambıllar bacağa yakın."),
  "Smith Machine Romanian Deadlift": tek("Smith_Machine_Stiff-Legged_Deadlift", "Kalça geriye, sırt düz, arka bacak gerilince dön."),
  "45° Back Extension": tek("Hyperextensions_Back_Extensions", "Kalçadan katlan, gövde bacakla aynı çizgiye gelince dur."),
  "Seated Leg Curl": tek("Seated_Leg_Curl", "Diz makinenin ekseninde, topukları alta çek, yavaş bırak."),
  "Lying Leg Curl": tek("Lying_Leg_Curls", "Kalça yastıktan kalkmasın, topukları kalçaya çek."),
  "Leg Extension": tek("Leg_Extensions", "Yukarıda bir an tut, yavaş indir."),
  "Single-Leg Leg Extension": tek("Single-Leg_Leg_Extension", "Tek bacak, yukarıda tut, savurma."),
  "Hip Abduction Machine": tek("Thigh_Abductor", "Dizleri dışa aç, bir an tut, yavaş kapat."),
  "Cable Hip Abduction": tek("", "Bileğe kablo, dik dur, bacağı yana aç. Gövde yatmasın."),
  "Dead Bug": tek("Dead_Bug", "Bel yere yapışık. Karşı kol ve bacağı nefes vererek uzat."),
  "Cable Pallof Press": tek("Pallof_Press", "Kabloya yan dur, elleri göğüsten ileri it, gövde dönmesin."),
  "Bird Dog": tek("", "Dört ayak üzerinde karşı kol ve bacağı uzat, bel sabit."),
  "Romanian Deadlift": tek("Romanian_Deadlift", "Kalça geriye, sırt düz, bar bacağa yakın."),
  // Isınmalar
  "Kalça Dairesi & Bacak Savurma (60 sn)": { p: [["Standing_Hip_Circles", "Kalça dairesi"], ["Front_Leg_Raises", "Bacak savurma"]], ip: "30 sn daire (iki yöne, iki bacak), 30 sn öne arkaya savurma. Bir yere tutun." },
  "Derin Squat Bekleme & Açma (60 sn)": { p: [["Sit_Squats", "Squat'a in ve bekle"]], ip: "İnebildiğin kadar in, altta kal. Dirseklerle dizleri dışa it. Topuklar yerde." },
  "Glute Bridge & Ayak Bileği Mobilite (60 sn)": { p: [["Butt_Lift_Bridge", "Glute bridge"], ["Ankle_Circles", "Bilek çevirme"]], ip: "30 sn köprü (yukarıda kalçayı sık), 30 sn bilekleri iki yöne çevir." },
  "Kol Çevirme & Omuz Açma (60 sn)": { p: [["Arm_Circles", "Kol çevirme"], ["Shoulder_Circles", "Omuz çevirme"]], ip: "Küçük dairelerle başla, büyüt. Öne ve geriye yap." },
  "Bant Pull-Apart & Kürek Sıkıştırma (60 sn)": { p: [["Band_Pull_Apart", "Lastiği iki yana aç"]], ip: "Kollar düz, lastiği göğse kadar aç, kürekleri birbirine yaklaştır. 15-20 tekrar." },
  "Göğüs Açma & Torasik Rotasyon (60 sn)": { p: [["Dynamic_Chest_Stretch", "Göğüs açma"], ["Torso_Rotation", "Gövde döndürme"]], ip: "30 sn kolları önde kapatıp geniş aç, 30 sn kalça sabit, üst gövdeyi sağa sola çevir. Top gerekmez." },
  "Omuz & Torasik Açma (60 sn)": { p: [["Arm_Circles", "Kol çevirme"], ["Torso_Rotation", "Gövde döndürme"]], ip: "30 sn kol daireleri, 30 sn üst gövdeyi sağa sola çevir. Top gerekmez." },
  "Kalça Mobilite & Derin Squat (60 sn)": { p: [["Standing_Hip_Circles", "Kalça dairesi"], ["Bodyweight_Squat", "Derin squat"]], ip: "30 sn kalça daireleri, 30 sn yavaş ve derin squat." },
  "Hafif Nabız Yükseltme — Jumping Jack / Yürüyüş (60 sn)": { p: [["", "Jumping jack"], ["Walking_Treadmill", "Yürüyüş"]], ip: "Jumping jack: zıplarken bacakları aç, kolları baş üstünde birleştir, geri dön. İstersen tempolu yürü." },
  // Soğuma
  "90/90 Diyafram Nefesi": tek("", "Sırt üstü uzan, bacakları sehpaya koy. 4 sn burundan al, 6 sn ağızdan yavaşça ver."),
  "Kapı / Direk Göğüs Açma": tek("", "Ön kolunu direğe yasla, gövdeni ters yöne hafifçe çevir. Omuz öne düşmesin."),
  "Torasik Open Book (Sırt Açma)": tek("", "Yan yat, üst diz yerde sabit. Üst kolunu yay çizerek karşıya aç."),
  "Child's Pose Lat Esnetme": tek("Childs_Pose", "Dizlerin üzerinde öne uzan, kollarını hafif sağa sonra sola yürüt."),
  "Kedi-İnek Omurga Mobilitesi": tek("Cat_Stretch", "Nefes alırken göğsü aç, verirken sırtı yuvarla. Yavaş, 8-10 tekrar."),
  "Duvar Meleği (Omuz Mobilitesi)": tek("", "Sırt ve kolların arkası duvarda. Kolları yavaşça yukarı kaydırıp indir."),
  "Çapraz Kol Arka Omuz Esnetme": tek("Shoulder_Stretch", "Kolunu göğsünün önünden geçir, diğer elinle dirsek üstünden çek. Omuz aşağıda."),
  "Thread the Needle (İğne İplik)": tek("", "Dört ayakta bir kolunu diğerinin altından uzatıp omzunu yere yaklaştır."),
  "Duvar Biceps & Ön Kol Açma": tek("Standing_Biceps_Stretch", "Avuç geriye bakacak şekilde elini duvara koy, gövdeni ters yöne çevir.", "Fotoğrafta duvar yok, eller arkada birleşiyor."),
  "Baş Üstü Triceps Esnetme": tek("Triceps_Stretch", "Elini sırtının ortasına koy, diğer elinle dirseğinden nazikçe aşağı it."),
  "90/90 Kalça & Quad Açma": tek("", "İki diz de 90° açıda yerde otur. Gövde dik öne eğil, sonra iki yana geç."),
  "Ayakta / Yerde Hamstring Esnetme": tek("Hamstring_Stretch", "Sırtı düz tut, diz arkasını zorlamadan gerilmeyi hisset.", "Fotoğraf yerde ve lastikle."),
  "Güvercin / Figure-4 Kalça Esnetme": tek("Ankle_On_The_Knee", "Bir bileğini diğer dizinin üstüne koy, alttaki bacağı göğsüne çek."),
  "Omuz Çevirme & Boyun Gevşetme": { p: [["Shoulder_Circles", "Omuz çevirme"], ["Side_Neck_Stretch", "Boyun"]], ip: "Omuzları geriye büyük dairelerle indir, başını sağa sola nazikçe yatır." }
};
const TABLO = new Map(Object.entries(HAM).map(([ad, x]) => [exerciseKey(ad), x]));
export const anlatimBilgi = (ad) => TABLO.get(exerciseKey(ad)) || null;
export const anlatimAdlari = () => Object.keys(HAM);

// Kart içinde de durabildiği için dokunuş dışarı taşmaz.
export function anlatimDugme(ad) {
  const kod = encodeURIComponent(ad).replace(/'/g, "%27");
  return `<button type="button" class="anlatim-dugme" onclick="event.stopPropagation();anlatimAc('${kod}')" aria-label="${escapeHtml(ad)} nasıl yapılır">▶ Nasıl?</button>`;
}

// Antrenman açılınca o günün fotoğrafları iner; salonda şebeke zayıfsa da açılır.
const inen = new Set();
export function anlatimOnYukle(sess) {
  (sess?.blocks || []).flatMap(b => b.items || []).forEach(it => (anlatimBilgi(it.name)?.p || []).forEach(([id]) => {
    if (!id || inen.has(id)) return;
    inen.add(id);
    [0, 1].forEach(n => { const i = new Image(); i.crossOrigin = "anonymous"; i.onerror = () => inen.delete(id); i.src = kare(id, n); });
  }));
}

export function anlatimKapat() { document.getElementById("anlatimModal")?.remove(); }

export function anlatimAc(kod) {
  const ad = decodeURIComponent(kod), x = anlatimBilgi(ad);
  anlatimKapat();
  const kareler = (x?.p || []).map(([id, baslik]) => `
      ${baslik ? `<div class="anlatim-baslik">${escapeHtml(baslik)}</div>` : ""}
      ${id ? `<div class="anlatim-kare"><img crossorigin="anonymous" src="${kare(id, 0)}" alt="${escapeHtml(ad)} başlangıç" onerror="this.parentNode.classList.add('yok')"><img crossorigin="anonymous" src="${kare(id, 1)}" alt="${escapeHtml(ad)} bitiş"><span>Fotoğraf inemedi. İnternet gelince tekrar aç.</span></div>` : ""}`).join("");
  const kutu = document.createElement("div");
  kutu.id = "anlatimModal";
  kutu.className = "modal-backdrop";
  kutu.onclick = (e) => { if (e.target === kutu) anlatimKapat(); };
  kutu.innerHTML = `<div class="modal" style="max-height:88dvh;overflow-y:auto;">
      <div class="row" style="margin-bottom:10px;align-items:flex-start;">
        <div style="font-size:16px;font-weight:700;flex:1;min-width:0;">${escapeHtml(ad)}</div>
        <button class="icon-btn" onclick="anlatimKapat()">Kapat</button>
      </div>
      ${kareler}
      ${x ? `<div style="font-size:14px;line-height:1.5;margin-top:10px;">${escapeHtml(x.ip)}</div>` : `<div class="muted">Bu hareket için hazır anlatım yok.</div>`}
      ${x?.not ? `<div class="muted" style="font-size:12px;margin-top:4px;">${escapeHtml(x.not)}</div>` : ""}
      <a class="btn btn-ghost" style="margin-top:12px;text-decoration:none;" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(ad.replace(/\(\d+ sn\)/, "") + " nasıl yapılır")}">YouTube'da videosuna bak</a>
    </div>`;
  document.body.appendChild(kutu);
  kutu.querySelectorAll("img").forEach(i => i.addEventListener("error", () => recordAppError("anlatim", "Hareket fotoğrafı yüklenemedi", false, { yer: ad }), { once: true }));
}
