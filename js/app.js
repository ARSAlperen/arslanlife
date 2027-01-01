import { aramaAnahtariDene } from "./internet.js?v=9.89.2";
import { anlatimAc, anlatimKapat } from "./anlatim.js?v=9.89.2";
import { olayGitKur, olayaGit, olayKalp, setOlayGun, openZamanCizgisi, closeZamanCizgisi, setOlayFilter, flushOlaylar } from "./olaylar.js?v=9.89.2";
import {
  APP_VERSION, NAV_MODULES, KARTLAR, state, saveLocal, profileDisplayName, todayISO, escapeHtml,
  merakTasi, kisiselVeriVar, profileGec, yedekHazirla, yedekYukle, yerDoluHaberi
} from "./state.js?v=9.89.2";
import {
  showToast, triggerToastUndo, haptic, hapticAcik, hapticAyarla
} from "./ui.js?v=9.89.2";
import {
  veriKasaKur, veriKasaCiz, anlikYedekAl, anlikYedekYukle, anlikYedekSil,
  bekleyenBulutGonder, onbellekTemizle, cakismaAc, cakismaSec, cakismaKapat,
  modulDisaAktar, ekranKullanimYaz, ekranKullanimSifirla
} from "./veri-kasa.js?v=9.89.2";
import {
  temaUygula, temaSec, temaPanelCiz, yenilikAc, yenilikKapat
} from "./yenilik.js?v=9.89.2";
import { watchLinkIsle, watchElleKaydet, paylasLinkIsle, iosKestirmeKopyala, iosKopruPanelCiz } from "./ios-kopru.js?v=9.89.2";
import { szAgriIkameSec, szTekElAdim, szDropsetEkle, szYorgunIndir, szTempoToggle, szKocTeshisCalistir } from "./spor-zeka.js?v=9.89.2";
import { bzKancaKur, bzSuBildirimToggle, bzSuHizliEkle, bzOrucToggle, bzOrucBaslat, bzSikSec, bzDisariOnayla, bzDisariReddet, bzBarkodKiyasKapat } from "./beslenme-zeka.js?v=9.89.2";
import { azKancaKur, azUcusPaketAc, azUcusPaketIndir, azUcusPaketSil, azBesDkOzetDinle, azFilmeGit, azKitabaGit, azModalKapat } from "./akis-zeka.js?v=9.89.2";
import { jzMakroGuncelle, jzMakroSec, jzAramaToggle, jzAramaYaz, jzSabitToggle, jzIcsIndir, jzKapsulTamam, jzKapsulErtele, jzBelgeKaydet, jzBelgeUyariKapat, jzMatrisKriterEkle, jzMatrisKriterSil, jzMatrisKriterAgirlik, jzMatrisSecenekEkle, jzMatrisSecenekSil, jzMatrisPuanVer, jzMatrisSifirla } from "./jarvis-zeka.js?v=9.89.2";
import { psOturumSec } from "./ps-deger.js?v=9.89.2";
import { geziRotaKisalt, geziButceKaydet, geziHarcamaEkle, geziHarcamaSil, pnrKopyala, hazirlikToggle, geziAdimKaydet } from "./gezi-butce.js?v=9.89.2";
import { bosAksamPlanla, yilOzetiAc, yilOzetiSlayt, yilOzetiKapat } from "./yil-ozeti.js?v=9.89.2";
import {
  testNtfyNotification, notifyDailyUrgentOnce
} from "./notify.js?v=9.89.2";
import {
  syncLocalErrorsToShared, updateSettingsErrorBadge, openErrorLogModal, closeErrorLogModal, setErrorLogFilter, toggleNtfyErrorsSetting, triggerTestErrorLog, hataSil, clearSharedErrorLogs, copyErrorLogReport, renderErrorLogModal
} from "./diagnostics.js?v=9.89.2";
import {
  testGeminiKey, testTmdbKey
} from "./gemini.js?v=9.89.2";
import {
  registerFirebaseCallbacks, initFirebase, pushSharedToCloud, pushPersonalToCloud, ortakHazir, diagnoseCloudConnection, oyunTazele, getCloudHandles
} from "./firebase.js?v=9.89.2";
import { bildirimBasla } from "./bildirim.js?v=9.89.2";
import { avKartiCiz, avTazele } from "./av.js?v=9.89.2";
import { eslestirKur, eslestirGoster, eslestirOkut, eslestirKopyala, eslestirYapistir, eslestirKapat } from "./eslestir.js?v=9.89.2";
import { taraFoto, taraSayfaSil, taraBaslat, taraIlan, taraAc, taraKopyala, taraGonder, taraSil } from "./tarayici.js?v=9.89.2";
import { eyZaman, eySes, eySesSil, eyBirak, eyVazgec, eseSesGeldi } from "./eseyaz.js?v=9.89.2";
import { sesKur, sesBasla, sesBitir, sesVazgec, sesGonder, sesCal } from "./sesnot.js?v=9.89.2";
import { aramaKur, openGlobalSearch, closeGlobalSearch, runGlobalSearch, jumpFromSearch, aramadanSor } from "./arama.js?v=9.89.2";
import {
  isWebAuthnSupported, setupSecurityLock, disableSecurityLock, kimlikDogrula, setLockDelay, setLockAlan, ozelAc, ozelKapali, kilitVazgec, KILIT_SURELERI, showLockScreen, triggerFaceIdUnlock, lockKeyPress, initSecurityListeners
} from "./security.js?v=9.89.2";
import {
  openKoc, closeKoc, kocHizli, kocSor, kocGit, kocPuan, kocKisalt, kocSureKapat, kocVakit, kocDegistir, kocSonraya, kocKucult, kocSes
} from "./koc.js?v=9.89.2";
import { kocSesAyarAcKapa, kocSesGucu, kocSesDene } from "./koc-2.js?v=9.89.2";
import {
  kocSogumaBaslat, kocSogumaAdim, kocSogumaEkle, kocSogumaDurdur, kocDerinYorum
} from "./koc-2.js?v=9.89.2";
import { halSec, hareketSure, hareketOnay, hareketOynat, hareketGec, hareketGeri, hareketSes } from "./hareket.js?v=9.89.2";
import {
  odakYaz, odakAdim, odakBitti, odakDuzelt, odakSec, odakAdimAc, odakAdimSec, odakIsinma, odakListe, odakGorunur, kocGitSonraki
} from "./odak.js?v=9.89.2";
import {
  registerSporHooks, tartiDenetle, tartiKabulEt, tartiUyariKapat, getTartiAlerts, trackPassiveSleepActivity, recordSleepFromShortcut, uykuArkaPlandan, uykuAdresKopyala, adjustSleepForDate, setSleepCardOpen, vucutHepsiAc, vucutUyku, vucutOlcum, setProgramSure, setGunHissi, hedefSec, hedefKaydet, hedefSil, renderSpor, renderVucut, setSporTab, startWorkoutSession, quickLogActivity, hafifKaydet, hafifBasla, hafifBitir, updateActiveSet, toggleActiveSetDone, rateActiveSet, setSessionMinutes, toggleSessionPain, setAdaptCardOpen, startDeloadWeek, stopDeloadWeek, snoozeDeloadWeek, editReturnDate, addSetToExercise, removeSetFromExercise, openAltModal, closeAltModal, selectAltEncoded, applyCustomAlt, addExtraExercise, finishWorkoutSession, cancelWorkoutSession, closeWorkoutSummaryModal, deleteHistoryItem, startTimer, stopTimer, kocDinlen, toggleTimerMute, openAppleMusic, openTargetsModal, setTargetsModalTab, closeTargetsModal, saveTargetsModal, onTargetProfileFormChange, autoCalcTargetsFromProfile, addMeasurement, deleteMeasurement, selectAnalyticsExercise, applyOverloadWeight, setAnalitikSubTab, setVucutSubTab, recordWeightFromShortcut, recordBodyComposition, recordBodyCompositionBatch, triggerBodySyncShortcut, copyBackgroundScaleUrl, setBodyChartMetric, setBodyChartOverlay, setBodyChartRange, toggleBodyRollingAvg, toggleBodyMorningOnly, setBodyDayAggMode, generateBodyCoachBriefing, toggleBodyManualForm, setBodyMacroGoal, saveManualBodyLog, deleteBodyLog, handleZeppScreenshot, applyBodyMacrosToNutrition, setVucutDetay, sendSporCoachMessage, askSporCoachQuick, clearSporCoachChat, sporArsivle, sporArsivAc
} from "./spor.js?v=9.89.2";
import { tumKurAc, tumYaz, tumSec, tumKur, tumAyarAc, tumUst, tumKoru, tumBirak, adimKaydet } from "./tum-program.js?v=9.89.2";
import {
  registerBeslenmeHook, gunTurDegistir, gunAyarAc, renderBeslenme, syncNutritionTargetsFromBodyIfAuto, isBeslenmeAiBusy, tabakOner, setMealDraftText, addWater, quickAddProteinShake, handleMealPhotoSelect, clearMealPhoto, analyzeAndAddMeal, addManualMeal, adjustMealQty, editMeal, deleteMeal, saveMealAsFavorite, addFavoriteMeal, removeFavoriteMeal, changeNutritionDate, toggleManualMealBox, openBarcodeScanner, startBarcodeCamera, closeBarcodeScanner, lookupBarcode, setBarcodeGramsPreset, updateBarcodeGrams, confirmBarcodeMeal, handleNutritionLabelPhoto, scanBarcodeFromPhoto, toggleBarcodeTorch, updateBarcodeName, estimateBarcodeProductWithAI, setCesitAcik, togglePaylas, eseGonder, ogunKutusuAl, saveMealEdit, recalcMeal, copyYesterdayMeals, refreshNutritionCoach, askDytMia, askDytMiaQuick, clearDytMiaChat, ogunEkle, gunHedefi, bzBarkodKiyasAktif
} from "./beslenme.js?v=9.89.2";
import { setMikroGorunum, toggleMikroHepsi, secMikro } from "./mikro.js?v=9.89.2";
import { sanatciAc, muzikEkranOku, muzikEkranSec, muzikEkranKapat, muzikEkranKaydet, eslesmeBaslat, eslesmeOy, eslesmeIsle, yeniCikanTazele, kapakTamamla } from "./dj.js?v=9.89.2";
import { favoriTani, hazirBaslat, hazirKur, hazirDegistir, ruhSec, ruhCevap, yenilikDegistir, havuzDoldur, havuzHazirla, havuzEk, djSoyle, djKuralSil, haftalikKur, haftalikAc } from "./dinle.js?v=9.89.2";
import { tadimAc, tadimDevam, tadimKapat, tadimCal, tadimKarar, tadimGeri, tadimSevilenCal, ozDuzeltAc, ozDuzelt } from "./tanima.js?v=9.89.2";
import { ruhPanel, ruhAnla, ruhOzelKaydet, ruhOzelDuzelt, ruhOzelSil, gecisAc, gecisAyarla, yolAc, yolCiz, yolKal, yolDur, yolCal, yolListe, yolRuhYap } from "./yolculuk.js?v=9.89.2";
import { kayitIste, kayitYapistir, unutulanAc, kanalGonder, konserTazele } from "./kayit.js?v=9.89.2";
import { registerMutfakHook, mutfakPanel, mutfakPlanAyar, mutfakYemekAc, mutfakListeAc, mutfakMalzemeSec, planOlustur, planDegistir, planCikar, tarifGetir, yemekYendi, planListeyeEkle, dolapEksikEkle, dolapFotoEkle, dolapTemizle, dolapOner, dolapPlanaKoy, menuFoto, menuYendi } from "./mutfak.js?v=9.89.2";
import { registerKiloHook, kcalAyarUygula } from "./kilo.js?v=9.89.2";
import {
  registerJarvisHooks, renderJarvis, askJarvisQuick, setJarvisDraft, toggleJarvisAutoSpeak, clearJarvisChat, handleJarvisPhotoSelect, clearJarvisPhoto, confirmJarvisSmartHomeCmd, openJarvisWithCard,
  jarvisYaptir, jarvisGonder, jarvisDinle, jarvisGeriAl, jarvisTekrar, jarvisPanodan, jarvisPaylas, jarvisSirOrt, jarvisKarar, jarvisOnayla, jarvisVazgec, jarvisEvKapat, jarvisPencereAc, jarvisPencereKapat, jarvisPencereAcik,
  jarvisUzmanAc
} from "./jarvis.js?v=9.89.2";
import { copCiz, copGeri, copDaha } from "./cop.js?v=9.89.2";
import { kkOzelBitir } from "./anaekran.js?v=9.89.2";
import { hediyeEkle, hediyeDurum, hediyeSil } from "./hediye.js?v=9.89.2";
import { jarvisAdYaz, jarvisSesSec, jarvisDilSil, hediyeDefteriAc, jarvisPanel, jarvisNotEkle, jarvisNotDuzelt, jarvisNotSil, jarvisBrifingAyar, jarvisUyariAyar, jarvisHatirlatmaSil, jarvisHatirlatmaKaydet, jarvisHatirlatmaDuzelt, jarvisRutinKaydet, jarvisRutinDuzelt, jarvisRutinSil, jarvisHedefSil, jarvisYetki, jarvisTakvimAl, jarvisTakvimSil, jarvisTakvimAd, jarvisSistemBak, jarvisKisiSil, jarvisAliskanlik, jarvisIstekKopyala, jarvisIstekSil, jarvisRandevuKaydet, jarvisRandevuSil, jarvisGunDegis, jarvisGunAc, jarvisDuzen, jarvisHuy, jarvisSurprizAdim, jarvisSurprizSil, jarvisMaceraAc, jarvisFisiltiAc, jarvisYerEkle, jarvisGelecek } from "./jarvis-panel.js?v=9.89.2";
import { postaCiz, postaCevapla, postaSec, postaGoruldu, sistemBak, sistemUyarilari } from "./jarvis-beyin.js?v=9.89.2";
import { randevuUyarilari } from "./randevu.js?v=9.89.2";
import { aksamAc, aksamKapat, aksamYeni, aksamOy, aksamPlanla, aksamCiz } from "./aksam.js?v=9.89.2";
import { tarifListeye, tarifSil } from "./mutfak.js?v=9.89.2";
import { halDegis, halGun, yarimDevam, yarimBitti, gosterFoto, gosterYap, dugmeleriOku, dugmelerHtml, dugmeCalistir, provaAyar, provaBasla, provaYaz, provaBitir, provaYine, kisaYolKur } from "./haller.js?v=9.89.2";
import { bilgeGordum } from "./bilge.js?v=9.89.2";
import { rekorAc, rekorCal, rekorSus, rekorSarkiAra, rekorSarkiSec, kartAyi, gelisimSekme, kirmaSec, kirmaBirak, doluAlet, doluSec, doluSonra } from "./gelisim.js?v=9.89.2";
import { getHedef as kocHedef } from "./koc.js?v=9.89.2";
import { itunesGetir } from "./muzik.js?v=9.89.2";
import { ocakHtml, ikiAsciAc, ikiAsciBasla, ikiAsciBitti, ikiAsciKapat, ikiAsciYedik, sofraYazi, sofraSaati, sofraKur, sofraBitti, sofraKaydir, sofraKapat, kurtarYazi, kurtar } from "./ocakbasi.js?v=9.89.2";
import { isirikYazi, isirikYaz, aksamYedim, acikmaYedim, acikmaHaber, ikiTabakBak, ikiTabakAyar, ikiTabakYer, ikiTabakVazgec, ikiTabakYaz } from "./ogun-zeka.js?v=9.89.2";
import { kokpitCiz, jarvisHali, kkEseYaz, kalpGonder, kkCiz, ortakPanelCiz, kkPanel, kkPanelKapat, kkPanelAcik, kkPanelAdi, kkTam, kkIsBitir, kkBugune, kkAc, kkKime, kkIsEkle, kkUrunEkle, kkAlindi, kkFatura, kkYedim, kkSu, kkSpor, kkCal } from "./anaekran.js?v=9.89.2";
import { bugunGorunumDegistir, bdDevret, bdBitir, bdGun, bdGunEkle, bdNot, bdPanelBitir, bdTasi } from "./buzdolabi.js?v=9.89.2";
import { yuMod, yuSabitle, yuKonus, yuBastan, yuCizYeniden, yuUyku } from "./yasayan-ev.js?v=9.89.2";
import { sehirYaz } from "./sehir.js?v=9.89.2";
import { anlatanHook, anlatanSatirlari, seyirHazirla } from "./anlatan.js?v=9.89.2";
import { sahneIste, sahneListe, sahneTakvim, sahneMuzik, sahneSil, sahneBaslat, sahneKapat, sahneAcik, pazarlikIstek, pazarlikBaslat, pazarlikTakvim } from "./sahne.js?v=9.89.2";
import { lazerAc, lazerKapat, lazerTekrar, nobetSec, nobetBasla, nobetUyut, nobetBitir } from "./ev-oyun.js?v=9.89.2";
import { ziyaretci, bodrumDokun, bodrumKol, bodrumDisko, bodrumListeye, filmAc, filmOynat } from "./ev-sir.js?v=9.89.2";
import { sayiHazirla, sayiAc, romanCevir, romanSonSec, romanPaylas, romanGonder, yarimYaz } from "./roman.js?v=9.89.2";
import { evSula, evNotYaz, evMiknatis, cerceveBak, cerceveSil, cerceveEkle } from "./ev-esya.js?v=9.89.2";
import { pcHohla } from "./pencere.js?v=9.89.2";
import { pansiyonGec, pansiyonSehir, pansiyonKart } from "./pansiyon.js?v=9.89.2";
import { tmDiz, tmTikla, tmOdulYaz, tmOdulSec, tmOdulDegis, tmOdulKoy, tmOnay } from "./tombala.js?v=9.89.2";
import { teraziAc } from "./terazi.js?v=9.89.2";
import { mkTopla, mkBirak } from "./miknatis.js?v=9.89.2";
import { sepetKip, sepetAc, sepetSozKoy, sepetSarkiAra, sepetSarkiKoy, sepetFotoKoy, sepetCal, kokuSal, kokuSor, geceDe, kapiKalem, kapiGeri, kapiResimYaz } from "./ev-nese.js?v=9.89.2";
import { defterAl, defterIsle, defterHamAyir, defterSayfa, defterAc, defterBitir, defterTasi, defterDuzelt, defterKonu, defterGun, defterIsYap, defterOrtak, defterSil, defterGordum, defterGonder, defterToparla, defterUyan, kuluckaKoy, kuluckaSec, kuluckaBeklet } from "./defter.js?v=9.89.2";
import { bitkiPencere, bitkiSuVer, bitkiHasta, bitkiTaburcu, hastaFoto, hastaHal, bitkiBalkon, bitkiTasindi, bitkiUst, bitkiEk } from "./bitki-bakim.js?v=9.89.2";
import { bobEller, bobGit, bobTekrar, bobKararSor, bobEksikListeye, pazarlikSor, teklifSil, aletFoto, aletTik, aletKaydet, aletEkle, aletCikar } from "./bob-ek.js?v=9.89.2";
import { lunaBelirti, lunaNotYaz, lunaPaylas } from "./luna-saglik.js?v=9.89.2";
import { mirilAc, mirilBul, mirilCal, mirilSira, mirilSus, mirilBuldum, mirilKaydet, mirilListe } from "./miril.js?v=9.89.2";
import { taramaKur, uygulamaTara, hizAcilis, hizOlc, hizYerAc } from "./tarama.js?v=9.89.2";
import { disariAc, disariGoster, cesaretBul, cesaretKarar, sirBul, sirGittik, romaBul, zarfAc, zarfGonder, zarfIslem, kutlamaBul, kacisFiltre } from "./disari.js?v=9.89.2";
import { paraAc, gezMenuFoto, menuAdet, menuNot, menuTemizle, menuKart, menuSoyle, etiketFoto, ulkeKural, paraHesap, bozukBul, olcuEkle, olcuSil } from "./para.js?v=9.89.2";
import { muzeAc, muzeSec, muzeListe, muzeHazirla, muzeSure, muzeEser, muzeGordu, muzeDinle, muzeFoto, muzeSor, muzeOner, muzeOneriSec, muzeYenile } from "./muze.js?v=9.89.2";
import { agacAc, agacTazele, agacSec, agacEkleAc, agacKisiEkle, agacKisiSil, agacSayfa, kahramanSec, kahramanKapat, kahramanSor, kahramanSes } from "./kitap-agac.js?v=9.89.2";
import "./defter-ses.js?v=9.89.2";
import { cuzdanAc, cuzdanSerit, cuzdanCevap, cuzdanHedef, cuzdanYorum, ekstreSec, ekstreSifre, ekstreTik, ekstreGrup, ekstreAc, ekstreYerSor, ekstreKaydet, ekstreVazgec } from "./cuzdan.js?v=9.89.2";
import { dava, davaKarar, dubYaz, dubGul, tarafTut, falBak, kacakBul } from "./kedi-oyun.js?v=9.89.2";
import { kapiTemaDegis } from "./kapi-tema.js?v=9.89.2";
import { kutlamaBak, calintiYap, evPostaCevap, evPostaSec } from "./ev-hayat.js?v=9.89.2";
import { suruklemeKur, gunDurumuYaz, birlesimYap, gozAc, gozYaz, gozUstlen } from "./birlestir.js?v=9.89.2";
import { mutfakEller, mutfakAdim, mutfakSayac, mutfakSayacSil, mutfakBitir, mutfakYarim, kocCanli } from "./eller.js?v=9.89.2";
import { dunyaDegis, dunyaYedik, dunyaEkle, dunyaSil, dunyaTarif, dunyaListe, dunyaBuyut, dunyaSec } from "./dunya.js?v=9.89.2";
import { oyunYap } from "./oyun-kap.js?v=9.89.2";
import { oyunYuru, oyunHarita, labBasla, labYeter, labMiyav, labKat } from "./labirent.js?v=9.89.2";
import { oyunSatiri, oyunKaldir, oyunTelepati, oyunEmoji, oyunHarf, oyunHizBasla, oyunHizDokun, oyunHizYeter, oyunCizSec, oyunKalem, oyunCizGeri, oyunCizGonder, oyunCizTahmin } from "./oyunlar.js?v=9.89.2";
import { masaYap, masaFoto, masaSatiri } from "./masa.js?v=9.89.2";
import { macYap } from "./masa-macera.js?v=9.89.2";
import { prYap } from "./masa-program.js?v=9.89.2";
import { kcYap } from "./masa-kacis.js?v=9.89.2";
import { barYap, barFoto } from "./bar.js?v=9.89.2";
import { gizemHazirla, gizemSec, gizemEle, gizemJoker, gizemSatiri, gizemGordum } from "./gizem.js?v=9.89.2";
import { kilik, kilikHook, kilikYokla, kilikBirak, kilikGor } from "./kostum.js?v=9.89.2";
import { evYaz, evDedikodu, evGrubuKarti } from "./konusan-ev.js?v=9.89.2";
import { haftaKonus, canliCagir, canliAc, canliKapat, canliAcik, canliSessiz, canliKisik, canliKes, canliTemiz, canliYaz, canliKamera, canliUnut, canliDevam, canliKucult, canliHook, canliFisilda, canliDugme } from "./canli.js?v=9.89.2";
import { deneyUyarisi } from "./dedektif.js?v=9.89.2";
import { ayAc, ayGit, ayGun } from "./ay-takvim.js?v=9.89.2";
import { serileriEsle } from "./tekrar.js?v=9.89.2";
import { ustalikHazirla, ustalikSatiri, ustalikSec, ustalikOyla, ustalikGetir, ustalikBirak, ustalikYeniUc, ustalikYaptik, ustalikBaskaGun, ustalikBuAksam, ustalikFoto, ustalikFotoSil, ustalikBak } from "./ustalik.js?v=9.89.2";
import { maceraHook, maceraHazirla, maceraBitti, maceraDegistir, maceraIste, maceraSatiri } from "./macera.js?v=9.89.2";
import { fisiltiHook, fisiltiAl, fisiltiBitir, fisiltiSatiri } from "./fisilti.js?v=9.89.2";
import { yerHook, yerBak, yerAc, yerSil, yerCiz } from "./yer.js?v=9.89.2";
import { brifingBasla } from "./brifing-kur.js?v=9.89.2";
// Tembel yükleme (Dalga 2): Akış ve Satın Alma ilk açılışta değil ilgili ekrana girilince indirilir.
let _akisMod = null, _akisYuk = null;
// Ekranın dosyası inemezse (yarım güncelleme) iPhone aynı sayfada bir daha denemez: ekran açıkken bir kez yenilenir,
// son-yer.js aynı ekrana döndürür.
function tembelHata(e, ekran) {
  const ANAHTAR = "arslanlife_tembel_yenile";
  let son = 0;
  try { son = Number(sessionStorage.getItem(ANAHTAR)) || 0; } catch {}
  if (currentView !== ekran || window.__arslanTarama || navigator.onLine === false || Date.now() - son < 600000) throw e;
  try { sessionStorage.setItem(ANAHTAR, String(Date.now())); } catch { throw e; }
  location.reload();
  return new Promise(() => {});
}
function akisYukle() {
  if (_akisMod) return Promise.resolve(_akisMod);
  if (!_akisYuk) {
    _akisYuk = import("./akis.js?v=9.89.2").then(m => {
      _akisMod = m;
      m.registerAkisHooks({
        goBack: () => goBack(),
        onAskJarvis: (card) => openJarvisWithCard(card),
        onTransfer: () => { if (currentView === "home") updateHome(); }
      });
      Object.assign(window, m);
      return m;
    }).catch(e => { _akisYuk = null; return tembelHata(e, "akis"); });
  }
  return _akisYuk;
}
// Modül indiyse hemen çizilir: tarama çizimin sonucuna aynı anda bakar.
const renderAkis = () => (_akisMod ? _akisMod.renderAkis() : akisYukle().then(m => m.renderAkis()));
const loadAkisFeed = (...a) => akisYukle().then(m => m.loadAkisFeed(...a));
const openAkisDetail = (...a) => (_akisMod ? _akisMod.openAkisDetail(...a) : (akisYukle().then(m => m.openAkisDetail(...a)), false));
const akisVideoAc = (...a) => (_akisMod ? _akisMod.akisVideoAc(...a) : false);
const akisPano = (...a) => akisYukle().then(m => m.akisPano(...a));
const akisSure = (...a) => akisYukle().then(m => m.akisSure(...a));
const akisKuralSoyle = (soz) => akisYukle().then(m => m.akisKuralSoyle(soz));
const akisBirak = () => { if (_akisMod) _akisMod.akisBirak(); };
const handleAkisBack = () => (_akisMod ? _akisMod.handleAkisBack() : false);
const getAkisPanelOpacity = () => (_akisMod ? _akisMod.getAkisPanelOpacity() : Number(localStorage.getItem("arslanlife_akis_panel_op") || 82));
const setAkisPanelOpacity = (...a) => akisYukle().then(m => m.setAkisPanelOpacity(...a));
const toggleAkisNightMode = (...a) => akisYukle().then(m => m.toggleAkisNightMode(...a));
const addAkisMutedWord = (...a) => akisYukle().then(m => m.addAkisMutedWord(...a));
const removeAkisMutedWord = (...a) => akisYukle().then(m => m.removeAkisMutedWord(...a));
const renderAkisMuteListInSettings = () => akisYukle().then(m => m.renderAkisMuteListInSettings());
const akisGit = (...a) => akisYukle().then(m => m.akisGit(...a));
import { akisSayiDinle, akisDevam, akisSohbet } from "./akis-dergi.js?v=9.89.2";
import { akisKapakYap, akisMuhabirFoto, akisMuhabirYaz, akisMuhabirGonder, akisIsYap } from "./akis-ek.js?v=9.89.2";
import {
  bobAdim, bobAlet, bobOnceSonra, selectBobProject, createBobProject, deleteBobProject, toggleBobMemoryPanel, setBobDraftText, clearBobPhoto, handleBobPhotoSelect, toggleBobVoiceInput, speakBobMessage, addBobMaterialsToShopping, askBobQuick, sendBobMessage
} from "./ustabob.js?v=9.89.2";
import { renderFilm, filmEsitle, setFilmTab, filmAcId, filmDetayKapat, getUpcomingTvAlerts } from "./film.js?v=9.89.2";
import {
  renderPlaces, setMekanTab, haritaTekrar, setPlaceStatusFilter, setPlaceFilterEncoded, fillPlaceFormWithGPS, fillPlaceFromMapLink, mekanForm, mekanAc, mekanPuan, simdiNereye, nereyeKapat, addPlace, togglePlaceStatus, editPlace, removePlace, locateNearMeOnMap, showOnMap, setDiscoverRadius, setDiscoverCategory, setDiscoverMode, setDiscoverCenterGPS, setDiscoverCenterManual, runDiscoverSearch, addDiscoveredToWishlist
} from "./mekan.js?v=9.89.2";
import {
  detectAisle, getPendingTasks, registerSmartHomeTaskProvider, alisveriseEkle, urunleriAyir, completeTaskFromHome, renderSharedList, setListDate, setTaskRangeMode, shiftTaskPeriod, toggleTaskForDate, setListMode, setTaskFilter, selectTaskAssignee, toggleRoutineForm, quickAddFrequentItem, addSharedItem, cycleItemAisle, cycleTaskAssignee, toggleSharedItem, editSharedItem, deleteSharedItem, clearCompletedShopping, moveOverdueTasksToToday, ucIs, ucSec, moveBacklogToToday, addRoutineTask, deleteRoutineTask, rutinDuzenle, dunkuRutin, onRoutineFreqChange, toggleSupermarketMode, shareShoppingWhatsApp, setKisiselSubTab, setKisiselNoteFilter, selectKisiselNoteTag, selectKisiselTaskTag, addPersonalNote, editPersonalNote, cyclePersonalNoteTag, deletePersonalNote, noteToTask, copyPersonalNotes, addPersonalTask, togglePersonalTask, editPersonalTask, deletePersonalTask, clearCompletedPersonalTasks, clearPersonalAiBox, copyPersonalAiBox, generatePersonalAiPlan
, sesliGorevEkle } from "./liste.js?v=9.89.2";
import {
  renderMuzik, setMusicNote, setManualSearchQuery, setMuzikTab, secMuzik, muzikSarkiMenu, muzikListeMenu, sanatciOnerme, antrenmanListesi, setMusicStyle, setMusicLang, setMusicEra, setMusicArc, setGymSubtype, setMusicCount, setMusicHours, setFavMoodFilter, toggleBlindMode, revealBlindTrack, runMusicQuickScenario, renameMusicPlaylist, copyMusicPlaylist, generateMusicRecommendations, extendMusicPlaylist, generateCoupleBlend, generateSimilarPlaylist, replaceMusicTrack, dislikeMusicTrack, restoreDislikedTrack, loadHistoryPlaylist, deleteHistoryPlaylist, saveCurrentPlaylist, saveHistoryPlaylist, loadSavedPlaylist, renameSavedPlaylist, deleteSavedPlaylist, exportSavedPlaylistToAppleMusic, toggleFavoriteTrack, toggleCoupleTrack, saveShareToFavorites, addShareToCouple, sendTrackToPartner, dismissMusicShare, searchManualTrack, clearManualSearch, addManualSearchResult, exportToAppleMusicShortcut, playTrackPreview, togglePlaylistPreview, stepPlaylistPreview, stopPlaylistPreview
} from "./muzik.js?v=9.89.2";
import {
  renderSeyahat, setSeyahatTab, geziTaslagi, selectTrip, toggleNewTripForm, createTrip, deleteTrip, addTripBooking, deleteTripBooking, editTripBooking, addItineraryItem, toggleItineraryItem, deleteItineraryItem, setPackingOwner, addPackingItem, applyPackingTemplate, generateSmartPackingList, applySmartPackingSuggestions, clearSmartPackingSuggestions, togglePackingItem, deletePackingItem, fetchLiveRates, updateFxAmountLive, updateFxCalc, swapFxCurrencies, sharePackingWhatsApp,
  toggleTripEdit, saveTripEdit, handleBookingPhoto
} from "./seyahat.js?v=9.89.2";
import { yakindaYenile } from "./yakinda.js?v=9.89.2";
import { grEski, grAn, grOzet, grAc, grGit, grGeri, grYer, grFoto, grAyar, grNasil, grGun, grMuze, grKendi, grDinle, grDegis, grSil, grYenile, grHazirla, grBitti, grSaat, grEkle, grGunKur, grSehir, grSec, grTabak, grGelis, grMekan, grKur, grBilet } from "./gezi-gor.js?v=9.89.2";
import { googleDene } from "./gezi-kaynak.js?v=9.89.2";
import { dunyamKim, dunyamUlke, dunyamSehir, dunyamSehirSil, dunyamIsaret, dunyamEkle, dunyamDoldur, dunyamAra, dunyamHazir, dunyamSehirAra, dunyamSec, dunyamListe, dunyamListeden, dunyamYakin, dunyamGittik, dunyamAc, dunyamRota, dunyamRotaAyar, dunyamRotaBul, dunyamOy, dunyamGeziyeCevir } from "./dunyam.js?v=9.89.2";
import { kartCevir, kartGit, kartSev, kartYenile, kartBastan } from "./dunyam-kart.js?v=9.89.2";
import { aracSec, aracIsSec, aracKayitSec, aracKaydi, aracDuzenle, aracRenk, aracKaydet, aracEkle, aracSil, aracHatirlat, editVehicleItem, saveVehicleKm, vehicleDone, vehicleTypeChanged, addVehicleItem, deleteVehicleItem } from "./arac.js?v=9.89.2";
import { kararMod, kararIs, kararDuzen, kararYenile, kararEkle, kararCikar, kararFikir, kararCevir, kararTamam } from "./karar.js?v=9.89.2";
import { listeYeri } from "./liste.js?v=9.89.2";
import { muzikYeri } from "./muzik.js?v=9.89.2";
import { seyahatYeri } from "./seyahat.js?v=9.89.2";
import { mekanYeri } from "./mekan.js?v=9.89.2";
import { kitapYeri } from "./kitap.js?v=9.89.2";
import { sporYeri, vucutYeri } from "./spor.js?v=9.89.2";
import { evYeri } from "./ev.js?v=9.89.2";
import { takvimYeri, ikimizYeri } from "./etkinlik.js?v=9.89.2";
import { akillievYeri } from "./akilliev.js?v=9.89.2";
import { sonYerKur, sonYerOku } from "./son-yer.js?v=9.89.2";
import { renderHepsi, hepsiGit, seritCiz, kardeseGit, gezinmeKur } from "./gezinme.js?v=9.89.2";
import { ayarlarKur, ayarlarCiz, ayarKapi, ayarKapiAcik, bildirimAc, bildirimPush, sessizYaz, haberTurYaz } from "./ayarlar.js?v=9.89.2";
import { aiKotaAc, videoGunlukYaz } from "./ai-kota.js?v=9.89.2";
import { renderIkimiz, ikHal, ikSoz, planOlur, planBaska } from "./ikimiz.js?v=9.89.2";
import { sehirSec, tatHazirla, tatIsaretle, tatEkle, sozOku, geziPuan, geziAni } from "./gezi-kapak.js?v=9.89.2";
import {
  renderEv, setEvTab, setExpenseMonth, kestirmeHarcama, editCategoryBudget, handleBankScreenshotImport, handleReceiptPhotoImport, registerEvHooks, deleteExpenseItem, shareExpenseSummaryWhatsApp, addBill, toggleBillPaid, editBill, deleteBill, getUpcomingEvAlerts, loadSmartHomeData, getSmartHomeAlerts, resetDeviceCare, editDeviceCareCycle, setSmartHomeSubTab, setSmartHomeTrendMetric, evSahneAc, evSahneAdim, evSahneCalistir, evOdaSec, evOdaAdi, evOdaSupur, sendCatSummaryNtfy, triggerLiveSmartHomeFetch, sendSmartHomeCommand, saveSmartHomePat, clearSmartHomePat, renderSmartHomeView, openSmartHomeConfirmModal, closeSmartHomeConfirmModal, confirmSmartHomeAction, completeSmartHomeTask, selectPetZeroPortion,
  addQuickExpense, toggleExpenseCategory, setExpenseCategory, saveExpenseEdit, toggleAllExpenses, handleBillPhoto, billKindChanged
} from "./ev.js?v=9.89.2";
import {
  renderEtkinlik, setEtkinlikTab, ikimizKancasi, etkinlikForm, etkinlikTekrar, etkinlikAc, setEventFilter, addEvent, editEvent, deleteEvent, exportEventToICS, getUpcomingEventAlerts, transferCinemaEventToFilm, transferRestaurantEventToPlace, dismissEventTransfer, shareEventWhatsApp, addSpecialDay, editSpecialDay, handleEventPhoto, editSpecialDayGift, dogumGunuEkle, dogumGunuGec, deleteSpecialDay, addTimeCapsule, openTimeCapsule, deleteTimeCapsule, setIkimizSubTab, setPulseScoreDraft, submitCouplePulse, toggleHuntCreateForm, createTreasureHunt, submitHuntStageAnswer, deleteTreasureHunt
} from "./etkinlik.js?v=9.89.2";
import {
  registerHavaHook, renderHava, refreshWeather, useMyLocationWeather, searchWeatherCity, addWeatherLocationFromSearch, selectWeatherLocation, removeWeatherLocation, initHomeWeatherSilent, renderHomeWeatherStrip
} from "./hava.js?v=9.89.2";
import { checkSundaySummaryBanner } from "./komuta.js?v=9.89.2";
import { registerPs5Hook, isPs5EnabledForProfile, loadPs5Deals, setPs5Tab, renderPs5, getPs5DealAlerts, ps5BulutGeldi } from "./ps5.js?v=9.89.2";
import {
  openToolsModal, closeToolsModal, setToolsTab, addQuickCard, editQuickCard, copyQuickCard, deleteQuickCard, saveParkingPinGPS, clearParkingPin, setCarkSubTab, startCoupleBracket, pickBracketChoice, resetCoupleBracket, updateBillSplitField, shareBillSplitWhatsApp, parkAc, parkSec, parkFotoSec
} from "./araclar.js?v=9.89.2";
import {
  okuBasla, okuBitir, okuSayfaAc, okuVazgec, okuKaydet, okuSec, kitapEkleAc, kitapKapakAc, renderKitap, setKitapTab, setKitapFilter, setKitapSearch, toggleBookAddPanel, searchBooksOnline, addBookFromSearch, addBookManual, handleShelfPhotoSelect, toggleShelfCandidate, confirmShelfBooks, startBookIsbnCamera, stopBookIsbnCamera, lookupBookIsbn, openBookDetail, closeBookDetail, toggleBookOwned, setBookStatus, setBookYear, updateBookPage, rateBook, editBookLentTo, sendBookToPriceRadar, deleteBook, setBookAiTarget, setBookAiMode, generateBookRecommendations, addRecBookToWishlist, addRecBookToRadar, editBookGoal, refreshMissingBookCovers, editBookCoverUrl, handleBookQuotePhoto, addBookQuoteManual, deleteBookQuote
} from "./kitap.js?v=9.89.2";
import {
  setMedSymptomFilter, setMedSearchQuery, toggleMedAddForm, addMedicineManual, handleMedPhotoScan, editMedicineExpiry, deleteMedicine, toggleMedDose, saveMedDose, stopMedDose, openMedBox, editMedPlace, askMedSymptom, addMedToList, toggleTravelPouch, setPouchDays, pouchToSuitcase, getExpiringMedicineAlerts
} from "./ilac.js?v=9.89.2";
import {
  registerBitkiHooks, togglePlantAddForm, addPlantManual, handleIdentifyPlantPhoto, handleLeafDoctorPhoto, logPlantAction, deletePlant, getPlantAlerts,
  setPlantWatered, waterAllPlants, toprakTesti
} from "./bitki.js?v=9.89.2";
import {
  selectLabMarker, toggleLabPlain, explainLabNames, makeDoctorQuestions, copyDoctorQuestions, questionsToAppointment, toggleLabManualForm, toggleLabTextImport, addLabTestManual, saveLabDraft, cancelLabDraft, dropLabRow, handleLabPhotoImport, handleLabTextImport, deleteLabTest
} from "./enabiz.js?v=9.89.2";
import { cizgiKur, cizgiTara } from "./cizgi.js?v=9.89.2";
import { gelenKur, gelenAc } from "./gelen.js?v=9.89.2";
import { simgeKur } from "./simge.js?v=9.89.2";
import { yakinKur, yakinAcik, yakinKapat, yakinGit, yakinOda, yakinSehir, yakinBitir } from "./yakinlas.js?v=9.89.2";
let _satinMod = null, _satinYuk = null;
// Son Nöbet (iki telefonlu oyun): yalnız açılınca iner.
function nobetAc() {
  import("./nobet.js?v=9.89.2")
    .then(m => m.ac({ ben: state.config.profile, bulut: getCloudHandles() }))
    .catch(() => window.showToast?.("Oyun inemedi. İnterneti kontrol edip yeniden dene."));
}
function satinYukle() {
  if (_satinMod) return Promise.resolve(_satinMod);
  if (!_satinYuk) _satinYuk = import("./satin.js?v=9.89.2").then(m => { _satinMod = m; return m; }).catch(e => { _satinYuk = null; return tembelHata(e, "satinalma"); });
  return _satinYuk;
}
const renderSatin = () => satinYukle().then(m => m.renderSatin());
const satinKayit = (...a) => satinYukle().then(m => m.satinKayit(...a));
import { satinUyarilari, fiyatYukle, satinCiz } from "./satin-veri.js?v=9.89.2";
import { anahtarYolla, kapiKur, kapiAc, kapiKapat, kapiKopyala, kapiDene, kapiDilSec, kodKarar, birakVazgec, birakYeni, isKap, kapBasla } from "./jarvis-kapi.js?v=9.89.2";
import { sesIziBasla, sesIziSil } from "./ses-izi.js?v=9.89.2";
import { yolKur, etkinlikKunye } from "./jarvis-yol.js?v=9.89.2";
import { jarvisAlan, jarvisAlanBak, istekUyarisi } from "./jarvis-guven.js?v=9.89.2";
import { pencereKur, pencereAc, pencereKopyala, pencereKapat, pencereAdres, pencereTazele } from "./ev-pencere.js?v=9.89.2";
import { flm, seansIsle } from "./film-veri.js?v=9.89.2";
import { tamAd, tamKapat } from "./film-tam.js?v=9.89.2";
import { geceIsle } from "./film-gece.js?v=9.89.2";
import "./film-deste.js?v=9.89.2";
import "./film-defter.js?v=9.89.2";
import "./film-kesif.js?v=9.89.2";
import "./film-gecmis.js?v=9.89.2";
import { filmAcilis } from "./film-akil.js?v=9.89.2";
import { psFotoOku } from "./ps-liste.js?v=9.89.2";
import { psIsKur } from "./ps-oyun.js?v=9.89.2";
import { isleriYap } from "./jarvis-is.js?v=9.89.2";
import { renderGise, giseBaglanti } from "./gise.js?v=9.89.2";
import { giseBiletOku, giseKocFoto, biletGit, biletTemizle, biletIndir } from "./gise-gece.js?v=9.89.2";
import { giseSayfa, giseTarih, uzakKur } from "./gise-uzak.js?v=9.89.2";
import "./gise-takip.js?v=9.89.2";
import { giseYukle } from "./gise-veri.js?v=9.89.2";
import { loadNowPlayingTR, setVizyonSearch, planCinemaFromMovie, saveVizyonToFilmList } from "./vizyon.js?v=9.89.2";


let currentView = "home";
let navHistory = []; // { ad, y }: önceki ekran ve o ekranda kalınan kaydırma yeri


// ================= APP ICON & AVATAR SWITCHER =================
const APP_ICONS = {
  japonya: "icon-japonya.png",
  retro: "icon-retro.png"
};

function applyAppIcon() {
  const key = state.config.appIcon === "retro" ? "retro" : "japonya";
  const src = APP_ICONS[key];
  const brandImg = document.getElementById("brandAvatarImg");
  if (brandImg) brandImg.src = src;
  const lockImg = document.getElementById("lockAvatarImg");
  if (lockImg) lockImg.src = src;
  const fav = document.getElementById("faviconLink");
  if (fav) fav.href = src;
  const apple = document.getElementById("appleTouchIconLink");
  if (apple) apple.href = src;
  ["japonya", "retro"].forEach(k => {
    document.getElementById("iconOpt-" + k)?.classList.toggle("active", k === key);
  });
}

function selectAppIcon(key) {
  state.config.appIcon = key === "retro" ? "retro" : "japonya";
  saveLocal();
  applyAppIcon();
  pushPersonalToCloud();
  showToast(key === "retro" ? "🏰 90'lar Şato ikonu seçildi!" : "🇯🇵 Japonya Köprüsü ikonu seçildi!", { type: "success" });
}

// ================= CUSTOMIZABLE BOTTOM NAV =================
function getAvailableNavModules() {
  return NAV_MODULES.filter(m => m.id !== "ps5" || isPs5EnabledForProfile());
}

function getNormalizedBottomTabs() {
  const validIds = new Set(getAvailableNavModules().map(m => m.id));
  const defaults = ["spor", "liste", "mekan"];
  const raw = Array.isArray(state.config.bottomTabs) ? state.config.bottomTabs : defaults;
  return [0, 1, 2].map(i => (validIds.has(raw[i]) ? raw[i] : defaults[i]));
}

let jarvisBasili = 0, jarvisUzun = false;
function jarvisDugmesi() {
  if (jarvisUzun) { jarvisUzun = false; return; }
  canliAc();
}
document.addEventListener("pointerdown", (e) => {
  jarvisUzun = false;
  if (!e.target.closest?.(".kk-jarvis")) return;
  jarvisBasili = setTimeout(() => { jarvisUzun = true; jarvisPencereAc(); }, 450);
});
["pointerup", "pointercancel"].forEach(o => document.addEventListener(o, () => clearTimeout(jarvisBasili)));
document.addEventListener("contextmenu", (e) => { if (e.target.closest?.(".kk-jarvis")) e.preventDefault(); });

function renderBottomNav() {
  const nav = document.getElementById("bottomNav");
  if (!nav) return;
  const tabs = getNormalizedBottomTabs();
  const byId = Object.fromEntries(getAvailableNavModules().map(m => [m.id, m]));

  const items = [
    { id: "home", icon: "🏠", label: "Ana Sayfa" },
    ...tabs.slice(0, 2).map(id => byId[id]),
    { id: "hepsi", icon: "▦", label: "Hepsi" }
  ];
  // Ortadaki düğme JARVIS: dokununca canlı konuşma açılır.
  // Basılı tutunca bulunduğun ekranın üstünde yazışma penceresi gelir.
  items.splice(2, 0, { id: "canli", icon: kilik()?.ikon || "🎙️", label: "JARVIS" });
  nav.style.gridTemplateColumns = `repeat(${items.length}, 1fr)`;

  nav.innerHTML = items.map(item => `
    <button type="button" class="bnav-btn ${item.id === "canli" ? `kk-jarvis ${jarvisHali()}` : currentView === item.id ? "active" : ""}" onclick="${item.id === "canli" ? "jarvisDugmesi()" : item.id === "home" ? "goHome()" : `openApp('${item.id}')`}">
      <span class="bnav-icon">${item.icon}</span>
      <span class="bnav-label">${escapeHtml(item.label)}</span>
    </button>
  `).join("");
}

function populateBottomTabSelectors() {
  const tabs = getNormalizedBottomTabs();
  [0, 1].forEach(idx => {
    const sel = document.getElementById(`cfgBottomTab${idx}`);
    if (!sel) return;
    sel.innerHTML = getAvailableNavModules().map(m =>
      `<option value="${m.id}" ${tabs[idx] === m.id ? "selected" : ""}>${m.icon} ${escapeHtml(m.label)}</option>`
    ).join("");
  });
}

function saveBottomTabsFromSettings() {
  // Çubukta iki seçim var; üçüncüsü eski sürümdeki telefonlar için olduğu gibi kalır.
  const picked = [0, 1].map(i => document.getElementById(`cfgBottomTab${i}`)?.value).filter(Boolean).concat(getNormalizedBottomTabs()[2]);
  if (picked.length === 3) {
    state.config.bottomTabs = picked;
    saveLocal();
    renderBottomNav();
    pushPersonalToCloud();
    showToast("Alt çubuk kısayolları güncellendi!", { type: "success" });
  }
}





// ================= HOME MODULE VISIBILITY (HIDE/SHOW) =================
function renderHiddenModuleToggles() {
  const box = document.getElementById("cfgHomeModuleToggles");
  if (!box) return;
  const hidden = new Set(state.config.hiddenModules || []);
  box.innerHTML = KARTLAR.filter(m => m.id !== "ps5" || isPs5EnabledForProfile()).map(m => {
    const isVisible = !hidden.has(m.id);
    return `<div class="chip ${isVisible ? "active" : ""}" onclick="toggleHiddenModule('${m.id}')">${m.icon} ${escapeHtml(m.label)} ${isVisible ? "✓" : ""}</div>`;
  }).join("");
}

function toggleHiddenModule(modId) {
  if (!Array.isArray(state.config.hiddenModules)) state.config.hiddenModules = [];
  if (state.config.hiddenModules.includes(modId)) {
    state.config.hiddenModules = state.config.hiddenModules.filter(id => id !== modId);
  } else {
    state.config.hiddenModules.push(modId);
  }
  saveLocal();
  renderHiddenModuleToggles();
  updateHome();
  pushPersonalToCloud();
}

// ================= HOME & NAVIGATION =================

let uyariListesi = [];
const UYARI_SEKME = { ev: setEvTab, takvim: (t) => { setEventFilter("yaklasan"); setEtkinlikTab(t); }, ikimiz: setIkimizSubTab, akilliev: setSmartHomeSubTab, film: setFilmTab, ps5: setPs5Tab, liste: setListMode, seyahat: setSeyahatTab, mekan: setMekanTab, kitap: setKitapTab, satinalma: () => {} };
// Yaklaşan satırına dokununca ilgili sayfanın doğru sekmesi açılır ve o kayıt ekrana getirilip parlatılır.
function uyariyaGit(i) {
  const a = uyariListesi[i];
  if (a) kaydaGit(a.git || [a.kind || "home"]);
}
olayGitKur((g) => kaydaGit(g));
// sabir: kaydın ekrana gelmesi için deneme sayısı. Bildirimle açılan uygulamada kayıt buluttan sonra gelir.
function kaydaGit([ekran, sekme, kayit, taslak], sabir = 8) {
  // Eski bildirimlerdeki fiyat radarı adresi satın almaya gider.
  if (ekran === "ev" && sekme === "radar") { ekran = "satinalma"; sekme = ""; kayit = String(kayit || "").replace(/^radar-/, "satin-"); }
  if (taslak) setJarvisDraft(taslak);
  if (ekran === "araclar") openToolsModal(sekme);
  else openApp(ekran);
  if (ekran === "jarvis") {
    if (sekme) jarvisPanel(sekme);
  } else if (sekme) UYARI_SEKME[ekran]?.(sekme);
  if (!kayit) return;
  if (ekran === "satinalma") { satinKayit(kayit.replace(/^satin-/, "")); return; }
  if (ekran === "ev" && sekme === "arac") aracKayitSec(kayit);
  let kez = 0;
  const acilan = currentView, bul = () => {
    if (currentView !== acilan) return;
    const el = document.querySelector(`[data-kayit="${CSS.escape(kayit)}"]`);
    if (!el) { if (++kez < sabir) setTimeout(bul, 150); return; }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.add("kayit-parla");
    setTimeout(() => el.classList.remove("kayit-parla"), 2600);
  };
  setTimeout(bul, 60);
}

// Aramadan gelen kayıt: önce o kaydın görüneceği ay, gün, süzgeç ya da gezi seçilir.
function aramadanGit([ekran, sekme, kayit, once = {}], sabir) {
  if (ekran === "ayarlar") { openSettings(); if (sekme) ayarKapi(sekme); return; }
  if (ekran === "panel") { goHome(); kkPanel(sekme); return; }
  if (ekran === "zaman") { cizgiTara(); openZamanCizgisi(); return; }
  if (once.tarih) { setTaskRangeMode("gun"); setListDate(once.tarih); }
  if (once.gezi) selectTrip(once.gezi);
  if (once.yer) grYer(once.gezi, once.yer);
  if (once.ay) setExpenseMonth(once.ay);
  if (once.film) { kaydaGit([ekran, sekme]); filmAcId(kayit); return; }
  if (ekran === "mekan" && kayit) { setPlaceStatusFilter("Tümü"); setPlaceFilterEncoded(encodeURIComponent("Tümü")); }
  if (once.kisisel) { setKisiselSubTab(once.kisisel); setKisiselNoteFilter("Tümü"); }
  kaydaGit([ekran, sekme, kayit], sabir);
  if (once.kitap) openBookDetail(once.kitap);
}
aramaKur({ kayda: (g) => aramadanGit(g), sor: (soz) => { openApp("jarvis"); askJarvisQuick(soz); } });

function renderHomeAlerts() {
  postaCiz();
  aksamCiz();
  yerCiz();
  const mk = document.getElementById("maceraKart");
  if (mk) mk.innerHTML = masaSatiri() + fisiltiSatiri() + oyunSatiri() + gizemSatiri() + maceraSatiri() + ustalikSatiri() + anlatanSatirlari();
  const alerts = [...getUpcomingEvAlerts(), ...getUpcomingTvAlerts(), ...getUpcomingEventAlerts(), ...getPs5DealAlerts(), ...satinUyarilari(), ...getExpiringMedicineAlerts(), ...getTartiAlerts(), ...getPlantAlerts(), ...randevuUyarilari(), ...deneyUyarisi(), ...sistemUyarilari(), ...istekUyarisi()];
  notifyDailyUrgentOnce([...alerts, ...getSmartHomeAlerts()]);
  // En acil olan en üstte: önce acil olanlar, sonra tarihi en yakın olanlar, tarihsizler en sonda.
  const sirali = alerts
    .map((a, i) => ({ a, i }))
    .sort((x, y) => {
      const ux = x.a.urgent ? 0 : 1, uy = y.a.urgent ? 0 : 1;
      if (ux !== uy) return ux - uy;
      const dx = typeof x.a.date === "string" && x.a.date ? x.a.date.slice(0, 10) : "9999-99-99";
      const dy = typeof y.a.date === "string" && y.a.date ? y.a.date.slice(0, 10) : "9999-99-99";
      if (dx !== dy) return dx < dy ? -1 : 1;
      return x.i - y.i;
    })
    .map(x => x.a);
  uyariListesi = sirali;
  kokpitCiz(sirali);
  suruklemeKur();
  gunDurumuYaz();
  kutlamaBak();
  sehirYaz();
}

function updateHome() {
  avKartiCiz();
  avTazele();
  renderZeynepLoveStrip();
  renderHomeWeatherStrip();
  renderHomeAlerts();
  checkSundaySummaryBanner();
  renderBottomNav();
}


function applyDynamicDayTheme() {
  const body = document.body;
  if (!body) return;
  body.classList.remove("theme-morning", "theme-day", "theme-evening", "theme-night");
  if (state.config?.dynamicTheme === false) return;
  const hr = new Date().getHours();
  if (hr >= 6 && hr < 12) body.classList.add("theme-morning");
  else if (hr >= 12 && hr < 18) body.classList.add("theme-day");
  else if (hr >= 18 && hr < 22) body.classList.add("theme-evening");
  else body.classList.add("theme-night");
}

function toggleDynamicTheme() {
  state.config.dynamicTheme = state.config.dynamicTheme === false ? true : false;
  saveLocal();
  applyDynamicDayTheme();
  showToast(state.config.dynamicTheme ? "🌅 Dinamik saat teması açıldı" : "🎨 Standart koyu tema aktif", { type: "info" });
}

// ================= SIRI & IPHONE SHORTCUTS DEEP-LINK BRIDGE =================
function copyShortcutUrl(kind) {
  const base = window.location.origin + window.location.pathname;
  const templates = {
    note: `${base}?add=note&tag=App%20Fikri&text=`,
    market: `${base}?add=market&text=`,
    water: `${base}?add=water&ml=500`,
    protein: `${base}?add=protein`,
    weight: `${base}?add=weight&kg=`,
    body: `${base}?add=body&kg=&fat=&lbm=`,
    meal: `${base}?add=meal&text=`,
    harcama: `${base}?add=harcama&merchant=Market&amount=`,
    sleep: `${base}?add=sleep&hours=`,
    sleepBed: `${base}?sleep=bed`,
    sleepWake: `${base}?sleep=wake`,
    musicGece: `${base}?open=muzik&scenario=gece`,
    musicPr: `${base}?open=muzik&scenario=pr`,
    beslenme: `${base}?open=beslenme`,
    filmTonight: `${base}?open=film&mode=tonight`
  };
  const url = templates[kind] || base;
  const msgMap = {
    note: "💡 Fikir Kestirme URL'si kopyalandı! Sonuna 'Dikte Edilen Metin' bağla.",
    market: "🛒 Market Kestirme URL'si kopyalandı! Sonuna ürün adını bağla.",
    water: "💧 +500ml Su URL'si kopyalandı! Tek tıkla çalışır.",
    protein: "🥤 +25g Protein URL'si kopyalandı! Tek tıkla çalışır.",
    weight: "⚖️ Kilo Kestirme URL'si kopyalandı! Sonuna 'Giriş İste (Sayı)' bağla.",
    body: "⚖️ Mi Scale 2 / Zepp Otomasyon URL'si kopyalandı! Apple Sağlık'tan Ağırlık (kg=), Yağ % (fat=) ve Yağsız Kütle (lbm=) bağla.",
    meal: "🍽️ AI Öğün URL'si kopyalandı! Sonuna 'Dikte Edilen Metin' bağla; açılınca AI otomatik hesaplar.",
    harcama: "💳 Harcama URL'si kopyalandı! Sonuna tutar bağla.",
    sleep: "😴 Apple Sağlık Uyku URL'si kopyalandı! Sonuna uyku süresini bağla.",
    sleepBed: "🌙 Yatış URL'si kopyalandı! Gece 'Şarja Takıldığında' otomasyonuna ekle.",
    sleepWake: "☀️ Uyanış URL'si kopyalandı! Sabah 'Şarjdan Çekildiğinde' otomasyonuna ekle.",
    musicGece: "🚗 Gece Sürüşü Müzik URL'si kopyalandı! Açılınca listeyi otomatik üretir.",
    musicPr: "🏋️ PR Kırma Müzik URL'si kopyalandı! Antrenman öncesi tek tıkla başlatır.",
    beslenme: "🥗 Beslenme Ekranı URL'si kopyalandı! Ana ekrana kısayol ekleyebilirsin.",
    filmTonight: "🎰 Bu Akşam Ne İzlesek URL'si kopyalandı! Açılınca karar çarkını direkt başlatır."
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => {
      showToast(msgMap[kind] || "Link kopyalandı!", { type: "success", duration: 4200 });
    }).catch(() => prompt("Kestirme URL'sini kopyala:", url));
  } else {
    prompt("Kestirme URL'sini kopyala:", url);
  }
}

// Bildirime dokununca: yalnız ekran açan adres kabul edilir, kayıt ekleyen kestirme adresleri buradan çalışmaz.
function bildirimdenAc(adres) {
  let u = null;
  try { u = new URL(adres); } catch {}
  if (!u || u.origin !== window.location.origin) return;
  const git = u.searchParams.get("open");
  if (!document.getElementById("settingsModal").classList.contains("hidden")) closeSettings();
  if (!git) { goHome(); return; }
  try { window.history.replaceState({}, document.title, `${window.location.pathname}?${new URLSearchParams([...u.searchParams].filter(([k]) => ["open", "tab", "gun", "kayit", "ad"].includes(k)))}`); } catch { return; }
  handleShortcutDeepLink();
}

// Kart, haberler yüklenince bulunur.
function akisKartiAc(id, kez = 0) {
  if (currentView === "akis" && !akisVideoAc(id) && !openAkisDetail(id) && kez < 80) setTimeout(() => akisKartiAc(id, kez + 1), 250);
}
function handleShortcutDeepLink() {
  const params = new URLSearchParams(window.location.search);
  const clearUrl = () => {
    try { window.history.replaceState({}, document.title, window.location.pathname); } catch {}
  };

  // 0. Apple Watch / Sağlık aktarımı (?watch=1), iPhone Paylaş (?paylas=...) & Hızlı Su (?su=250)
  const suParam = Number(params.get("su") || 0);
  if (suParam > 0 && suParam <= 2000) { bzSuHizliEkle(suParam); clearUrl(); openApp("beslenme"); return; }
  if (watchLinkIsle(params)) { clearUrl(); updateHome(); return; }
  if (paylasLinkIsle(params, openApp)) { clearUrl(); return; }

  // 1. Sleep bed/wake automation
  const sleepMode = (params.get("sleep") || "").trim().toLowerCase();
  if (sleepMode === "bed" || sleepMode === "wake") {
    const res = recordSleepFromShortcut({ mode: sleepMode });
    showToast(res.msg, { type: res.ok ? "success" : "info", duration: 4200 });
    clearUrl();
    updateHome();
    return;
  }

  // 2. Direct module / scenario deep-link (?open=...)
  const openTarget = (params.get("open") || "").trim().toLowerCase();
  if (openTarget) {
    const tab = (params.get("tab") || "").trim().toLowerCase();
    const scenario = (params.get("scenario") || "").trim().toLowerCase();
    clearUrl();
    const gun = params.get("gun") || "";
    const validViews = ["jarvis", "akis", "spor", "beslenme", "vucut", "film", "mekan", "liste", "muzik", "seyahat", "akilliev", "ev", "satinalma", "etkinlik", "takvim", "ikimiz", "kitap", "hava", "ps5"];
    // Bildirimden gelen kart ve araç kapıları.
    if (openTarget === "panel" && ["gizem", "oyunlar", "yarimkare", "buzdolabi", "pazarlik", "miknatis", "tombala", "evposta", "asci", "sepet", "dublaj", "atisma", "kapiresim", "kedikosesi", "defter", "cuzdan", "bitkisesi", "lunavet", "aletkutusu", "ustapazarlik", "miril", "muze", "disari", "ustalik", "jarvisis", "jarviskapi", "jarviskod"].includes(params.get("ad"))) { goHome(); kkPanel(params.get("ad")); return; }
    const kayit = params.get("kayit") || "";
    if (openTarget === "akis" && /^kart-[\w-]+$/.test(kayit)) { openApp("akis"); akisKartiAc(kayit.slice(5)); return; }
    if (openTarget === "akis" && tab === "gazete") { openApp("akis"); akisGit("gazete"); return; }
    if (openTarget === "akis" && tab === "istek") { openApp("akis"); akisPano("istek"); return; }
    if (openTarget === "akis" && tab === "video") { openApp("akis"); akisPano("video"); return; }
    if (openTarget === "etkinlik") {
      const g = params.get("g") || "", koc = params.get("koc") || "", sayfa = params.get("sayfa") || "", t = params.get("t") || "";
      // Eski bildirimler ajandayı ve özel günleri hâlâ bu adla çağırır.
      if (["ajanda", "ozel"].includes(tab) || /^(etkinlik|ozel)-/.test(kayit)) aramadanGit(["takvim", tab || "ajanda", /^[a-z]+-[\w-]+$/.test(kayit) ? kayit : ""], 60);
      else { openApp("etkinlik"); if (g) giseBaglanti({ g, bilet: params.get("bilet") === "1" }); else if (t) giseTarih(t, params.get("bilet") === "1"); else if (koc) biletGit(koc); else if (sayfa) giseSayfa(sayfa); }
      return;
    }
    if (UYARI_SEKME[openTarget] && openTarget !== "film" && (tab || kayit)) {
      aramadanGit([openTarget, tab, /^[a-z]+-[\w-]+$/.test(kayit) ? kayit : "", /^\d{4}-\d\d-\d\d$/.test(gun) ? { tarih: gun } : {}], 60);
      return;
    }
    if (openTarget === "araclar") { openToolsModal(tab || "bilgi"); return; }
    if (openTarget === "zaman") { cizgiTara(); openZamanCizgisi(); return; }
    if (validViews.includes(openTarget)) {
      openApp(openTarget);
      if (openTarget === "liste" && /^\d{4}-\d\d-\d\d$/.test(gun)) { setListMode("gorev"); setListDate(gun); }
      if (openTarget === "akis" && Number(params.get("dk")) > 0) akisSure(Math.min(30, Number(params.get("dk"))));
      if (openTarget === "spor") {
        if (tab === "korelasyon") {
          setSporTab("analitik");
        } else if (["ozet", "aktif", "vucut", "beslenme", "analitik", "gecmis"].includes(tab)) {
          setSporTab(tab);
        }
      } else if (openTarget === "film") {
        const mode = (params.get("mode") || "").trim().toLowerCase();
        setFilmTab(mode === "tonight" ? mode : tab);
      } else if (openTarget === "muzik" && scenario) {
        const scMap = { gece: 0, kahvalti: 1, pr: 2, nordic: 3, aksam: 4, odak: 5, yagmur: 6 };
        const scIdx = scMap[scenario] ?? (Number.isInteger(Number(scenario)) ? Number(scenario) : -1);
        if (scIdx >= 0 && scIdx <= 6) {
          setTimeout(() => runMusicQuickScenario(scIdx), 220);
        }
      }
    }
    return;
  }

  // 3. Quick-add actions (?add=...)
  const action = (params.get("add") || "").trim().toLowerCase();
  if (!action) return;
  const text = (params.get("text") || "").trim();
  const tag = (params.get("tag") || "").trim();
  const now = Date.now();
  const today = todayISO();

  if (action === "jarvis" && text) {
    openApp("jarvis");
    jarvisPaylas(text, null);
  } else if (action === "defter" && text) {
    goHome();
    kkPanel("defter");
    defterAl(text);
  } else if (action === "note" && text) {
    if (!Array.isArray(state.personalNotes)) state.personalNotes = [];
    const validTag = ["App Fikri", "İş", "Kişisel"].includes(tag) ? tag : "App Fikri";
    state.personalNotes.unshift({ id: now, text, tag: validTag, date: today, updatedAt: now });
    saveLocal();
    pushPersonalToCloud(true);
    openApp("liste");
    setListMode("kisisel");
    showToast(`⚡ Kestirme notu eklendi (${validTag})`, { type: "success", duration: 3800 });
  } else if (action === "task" && text) {
    if (!Array.isArray(state.personalTasks)) state.personalTasks = [];
    const validTag = tag === "Kişisel" ? "Kişisel" : "İş";
    state.personalTasks.unshift({ id: now, text, tag: validTag, done: false, date: today, updatedAt: now });
    saveLocal();
    pushPersonalToCloud(true);
    openApp("liste");
    setListMode("kisisel");
    setKisiselSubTab("gorevler");
    showToast("⚡ Kişisel görev eklendi!", { type: "success", duration: 3800 });
  } else if (action === "market" && text) {
    const n = alisveriseEkle(urunleriAyir(text).map(t => ({ text: t })));
    saveLocal();
    pushSharedToCloud(true);
    openApp("liste");
    setListMode("alisveris");
    showToast(n ? `🛒 "${text}" alışveriş listesine eklendi!` : `"${text}" zaten listede.`, { type: "success", duration: 3800 });
  } else if (action === "sleep") {
    const res = recordSleepFromShortcut({
      hoursRaw: params.get("hours") || params.get("duration") || params.get("h"),
      minutesRaw: params.get("minutes") || params.get("min"),
      secondsRaw: params.get("seconds") || params.get("sec")
    });
    showToast(res.msg, { type: res.ok ? "success" : "error", duration: 4200 });
    updateHome();
  } else if (action === "water") {
    const ml = Math.max(50, Math.min(2000, parseInt(params.get("ml") || "500", 10) || 500));
    addWater(ml);
    showToast(`💧 +${ml} ml su eklendi!`, { type: "success", duration: 3500 });
  } else if (action === "protein") {
    quickAddProteinShake();
    openApp("beslenme");
  } else if (action === "body" || action === "scale" || action === "zepp") {
    const batchParam = params.get("batch") || params.get("rows") || "";
    const wParam = params.get("w") || "";
    const fParam = params.get("f") || "";
    const lParam = params.get("l") || "";
    const isBatch = Boolean(batchParam || wParam);
    const res = isBatch
      ? recordBodyCompositionBatch({ batch: batchParam, w: wParam, f: fParam, l: lParam, source: "Apple Sağlık" })
      : recordBodyComposition({
          date: params.get("date") || params.get("d") || undefined,
          kg: params.get("kg") || params.get("weight") || params.get("val"),
          fat: params.get("fat") || params.get("fatPct"),
          lbm: params.get("lbm") || params.get("lbmKg"),
          muscle: params.get("muscle") || params.get("muscleKg"),
          water: params.get("water") || params.get("waterPct"),
          bone: params.get("bone") || params.get("boneKg"),
          visceral: params.get("visceral"),
          bmr: params.get("bmr"),
          bmi: params.get("bmi"),
          source: "Apple Sağlık"
        });
    showToast(res.msg, { type: res.ok ? "success" : "error", duration: 4500 });
    if (res.ok) {
      openApp("vucut");
    }
  } else if (action === "weight" || action === "kilo") {
    const res = recordWeightFromShortcut(params.get("kg") || params.get("val") || text);
    showToast(res.msg, { type: res.ok ? "success" : "error", duration: 4000 });
    if (res.ok) {
      openApp("vucut");
    }
  } else if ((action === "meal" || action === "ogun") && text) {
    openApp("beslenme");
    setMealDraftText(text);
    renderBeslenme();
    showToast(`🍽️ "${text}" için AI makro analizi başlatılıyor...`, { type: "info", duration: 3200 });
    setTimeout(() => {
      const inp = document.getElementById("mealTextInput") || document.getElementById("mealAiInput") || document.getElementById("aiMealInput");
      if (inp) inp.value = text;
      analyzeAndAddMeal();
    }, 220);
  } else if (action === "harcama") {
    const amt = tutarCoz(params.get("amount"));
    const merchant = (params.get("merchant") || text || "Hızlı Harcama").trim();
    if (amt > 0) {
      const kayit = { merchant, amount: amt, cat: params.get("cat") || "" }, r = kestirmeHarcama(kayit);
      openApp("ev");
      setEvTab("harcama");
      if (r.eski) showToast(`${r.eski.merchant} (${amt.toLocaleString("tr-TR")} ₺) zaten yazılı, ikinci kez eklemedim.`, { duration: 7000, undoLabel: "Yine de ekle", onUndo: () => { kestirmeHarcama({ ...kayit, yine: true }); renderEv(); } });
      else showToast(`💳 ${merchant} (${amt.toLocaleString("tr-TR")} ₺) harcamaya eklendi, tür: ${r.yeni.category}.`, { type: "success", duration: 3800 });
    }
  }
  clearUrl();
}

// "₺1.234,50", "1,234.50" ve "185" yazımlarını okur: sondaki ayraçtan sonra bir ya da iki hane varsa kuruştur.
function tutarCoz(ham) {
  const s = String(ham || "").replace(/[^\d.,]/g, "").replace(/[.,]+$/, ""), m = s.match(/[.,](\d{1,2})$/);
  return Number(`${(m ? s.slice(0, m.index) : s).replace(/[.,]/g, "") || 0}.${m ? m[1] : 0}`);
}

function showView(name) {
  if (name !== currentView) jarvisSirOrt();
  if (currentView === "akis" && name !== "akis") akisBirak();
  if (kkPanelAcik()) kkPanelKapat();
  currentView = name;
  document.body.dataset.ekran = name;
  ["home", "jarvis", "spor", "beslenme", "vucut", "akis", "film", "mekan", "liste", "muzik", "seyahat", "akilliev", "ev", "satinalma", "etkinlik", "takvim", "ikimiz", "hepsi", "kitap", "hava", "ps5"].forEach(v => {
    document.getElementById("view-" + v)?.classList.add("hidden");
  });
  document.getElementById("view-" + name)?.classList.remove("hidden");
  document.body.classList.toggle("akis-fullscreen", name === "akis");
  const isHome = name === "home";
  seritCiz(name);
  document.getElementById("backBtn").classList.toggle("hidden", isHome);
  document.getElementById("brandHeader").classList.toggle("hidden", !isHome);
  document.getElementById("brandAvatarImg")?.classList.toggle("hidden", !isHome);
  deferredPersonalSync = false;
  deferredSharedSync = false;
  if (isHome) { updateHome(); initHomeWeatherSilent(); }
  else renderBottomNav();
}

function goHome() {
  if (currentView === "home") {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  navHistory = [];
  yerBirak();
  showView("home");
  window.scrollTo({ top: 0, behavior: "instant" });
}

function antrenmanMuzigi() {
  openApp("muzik");
  antrenmanListesi();
}


function openApp(name) {
  if (name === "ps5" && !isPs5EnabledForProfile()) {
    showToast("PS5 Radar sadece Alperen profilinde aktiftir.");
    return;
  }
  if (currentView === name) {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const basladi = performance.now();
  ekranKullanimYaz(name);
  navHistory.push({ ad: currentView, y: window.scrollY });
  showView(name);
  window.scrollTo({ top: 0, behavior: "instant" });
  if (name === "spor") { setSporTab(state.spor.activeSession ? "aktif" : "ozet"); odakGorunur(); }
  if (name === "beslenme") renderBeslenme();
  if (name === "vucut") renderVucut();
  if (name === "jarvis") renderJarvis();
  if (name === "akis") { renderAkis(); loadAkisFeed(false); }
  if (name === "film") renderFilm();
  if (name === "mekan") renderPlaces();
  if (name === "liste") renderSharedList();
  if (name === "muzik") { renderMuzik(); favoriTani(); konserTazele(); havuzHazirla().then(haftalikKur).then(havuzEk).then(yeniCikanTazele).then(kapakTamamla).catch(() => {}); }
  if (name === "seyahat") renderSeyahat();
  if (name === "akilliev") {
    if (!document.getElementById("view-akilliev")) {
      const shell = document.querySelector(".app-shell") || document.body;
      const v = document.createElement("div");
      v.id = "view-akilliev";
      v.innerHTML = '<div id="akilliev-content"></div>';
      shell.appendChild(v);
    }
    document.getElementById("view-akilliev")?.classList.remove("hidden");
    renderSmartHomeView();
  }
  if (name === "ev") renderEv();
  if (name === "satinalma") renderSatin();
  if (name === "etkinlik") renderGise(); if (name === "takvim") renderEtkinlik();
  if (name === "ikimiz") renderIkimiz();
  if (name === "hepsi") renderHepsi();
  if (name === "hava") refreshWeather(false);
  if (name === "kitap") { renderKitap(); refreshMissingBookCovers(false); }
  if (name === "ps5") { renderPs5(); loadPs5Deals(false); }
  hizOlc(name, basladi);
}



const ZEYNEP_LOVE_NOTES = [
  "Yanındayım. 🤍",
  "Bugün hiçbir şeye yetişmek zorunda değilsin. 🤍",
  "Seni seviyorum Zeynep. 💛",
  "Ne zaman istersen, buradayım. 🤍",
  "Bırak bugün işleri ben halledeyim. ☕",
  "Bir yudum su, derin bir nefes. Acelesi yok. 💧",
  "Canın ne isterse söyle, ben hallederim. 💛",
  "Konuşmak da susmak da olur, ben buradayım. 🌙",
  "Akşam bir battaniye, sıcak bir çay ve yan yana biz. ☕",
  "Elin hep elimde. 🤍",
  "Dinlenmek de bir iştir, bugün onu yap. ☁️",
  "İyi ki varsın Zeynep. 💛"
];

let zeynepLoveOffset = 0;

function getZeynepLoveIndex() {
  const now = new Date();
  const dayNum = Math.floor(now.getTime() / 86400000);
  const slot = Math.floor(now.getHours() / 6); // rotates every 6 hours automatically
  return (dayNum * 4 + slot + zeynepLoveOffset) % ZEYNEP_LOVE_NOTES.length;
}

function renderZeynepLoveStrip() {
  const box = document.getElementById("homeZeynepLoveStrip");
  const txt = document.getElementById("homeZeynepLoveText");
  if (!box || !txt) return;
  const isZeynep = (state.config?.profile || "alperen") === "zeynep";
  box.classList.toggle("hidden", !isZeynep);
  if (isZeynep) {
    txt.textContent = ZEYNEP_LOVE_NOTES[getZeynepLoveIndex()];
  }
}

function nextZeynepLoveNote() {
  zeynepLoveOffset = (zeynepLoveOffset + 1) % ZEYNEP_LOVE_NOTES.length;
  renderZeynepLoveStrip();
}




function openTasksFromHome() {
  const pending = getPendingTasks();
  const targetDate = pending.length ? pending[0].date : todayISO();
  setListDate(targetDate);
  openApp("liste");
  setListMode("gorev");
}

// Bir ekranı elindeki veriyle yeniden çizer (geri dönüş ve JARVIS değişiklikleri).
function ekranCiz(ad) {
  if (ad === "spor") renderSpor();
  if (ad === "beslenme") renderBeslenme();
  if (ad === "jarvis") renderJarvis();
  if (ad === "akis") renderAkis();
  if (ad === "vucut") renderVucut();
  if (ad === "film") renderFilm();
  if (ad === "mekan") renderPlaces();
  if (ad === "liste") renderSharedList();
  if (ad === "muzik") renderMuzik();
  if (ad === "seyahat") renderSeyahat();
  if (ad === "akilliev") renderSmartHomeView();
  if (ad === "ev") renderEv();
  if (ad === "etkinlik") renderGise(); if (ad === "takvim") renderEtkinlik();
  if (ad === "ikimiz") renderIkimiz();
  if (ad === "hepsi") renderHepsi();
  if (ad === "kitap") renderKitap();
  if (ad === "satinalma") renderSatin();
  if (ad === "hava") renderHava();
  if (ad === "ps5") renderPs5();
}

function goBack() {
  if (jarvisPencereAcik()) { jarvisPencereKapat(); return; }
  const searchM = document.getElementById("searchModal");
  if (searchM && !searchM.classList.contains("hidden")) { closeGlobalSearch(); return; }
  const targetsM = document.getElementById("targetsModal");
  if (targetsM && !targetsM.classList.contains("hidden")) { closeTargetsModal(); return; }
  const kocM = document.getElementById("kocModal");
  if (kocM && !kocM.classList.contains("hidden")) { closeKoc(); return; }
  if (document.getElementById("anlatimModal")) { anlatimKapat(); return; }
  const altM = document.getElementById("altModal");
  if (altM && !altM.classList.contains("hidden")) { closeAltModal(); return; }
  const setM = document.getElementById("settingsModal");
  if (setM && !setM.classList.contains("hidden")) { if (ayarKapiAcik()) ayarKapi(); else closeSettings(); return; }
  const bcM = document.getElementById("barcodeModal");
  if (bcM && !bcM.classList.contains("hidden")) { closeBarcodeScanner(); return; }
  const tlM = document.getElementById("toolsModal");
  if (tlM && !tlM.classList.contains("hidden")) { closeToolsModal(); return; }
  const acik = (id) => { const m = document.getElementById(id); return m && !m.classList.contains("hidden"); };
  if (acik("olayModal")) { closeZamanCizgisi(); return; }
  if (acik("bookDetailModal")) { closeBookDetail(); return; }
  if (acik("filmDetayModal")) { filmDetayKapat(); return; }
  if (acik("filmTam")) { tamKapat(); return; }
  if (acik("workoutSummaryModal")) { closeWorkoutSummaryModal(); return; }
  const erM = document.getElementById("errorLogModal");
  if (erM && !erM.classList.contains("hidden")) { closeErrorLogModal(); return; }
  if (currentView === "akis" && handleAkisBack()) return;
  if (currentView === "home") return;
  const { ad: prev, y } = navHistory.pop() || { ad: "home", y: 0 };
  showView(prev);
  ekranCiz(prev);
  if (prev === "ps5") {
    if (isPs5EnabledForProfile()) renderPs5();
    else showView("home");
  }
  yereDon(y);
}

// Geri dönünce ekran kaldığı yerde açılır. İçerik sonradan uzuyorsa kısa süre beklenir; kişi dokunursa bırakılır.
let yerBirak = () => {};
function yereDon(y) {
  yerBirak();
  const ekran = currentView, son = Date.now() + 1500;
  let bitti = false;
  const birak = yerBirak = () => { bitti = true; ["touchstart", "wheel"].forEach(o => window.removeEventListener(o, birak)); };
  ["touchstart", "wheel"].forEach(o => window.addEventListener(o, birak, { passive: true }));
  const dene = () => {
    if (bitti) return;
    if (currentView !== ekran || Date.now() > son) { birak(); return; }
    if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: "instant" });
    requestAnimationFrame(dene);
  };
  dene();
}

// Açılışta kaldığın yere döner. Kestirme ya da bildirim adresiyle açılmışsa o adres geçerlidir.
function sonYereDon() {
  const x = sonYerOku();
  if (!x || [...new URLSearchParams(window.location.search).keys()].some(k => k !== "v")) return;
  try {
    if (x.e === "ps5" && !isPs5EnabledForProfile()) return;
    if (x.e !== "home") {
      if (!document.getElementById("view-" + x.e)) return;
      openApp(x.e);
      x.s?.forEach(([ad, deger]) => window[ad]?.(deger));
    } else if (x.p) kkPanel(x.p);
    if (x.y) yereDon(x.y);
  } catch (e) { console.warn("Kaldığın yer:", e); goHome(); }
}

// ================= DEVICE PAIRING (1-CODE SYNC) =================
// Eşleştirme kodundan gelen ayarları yerleştirir. Kurulu telefonun kişisi değişmez: başka kişiye ait giriş alınmaz.
async function eslestirmeUygula({ ayar, profil }) {
  const kurulu = kisiselVeriVar() && (state.config.firebaseRaw || "").trim(), benim = state.config.profile || "alperen";
  if (profil && !kurulu) state.config.profile = profil;
  else if (profil && profil !== benim) ["authEmail", "authPass", "ntfyTopic"].forEach(k => delete ayar[k]);
  Object.assign(state.config, ayar);
  saveLocal();
  if (!document.getElementById("settingsModal").classList.contains("hidden")) openSettings();
  const res = await initFirebase();
  verifyApiKeys();
  initHomeWeatherSilent();
  updateHome();
  const kisi = profileDisplayName(state.config.profile);
  if (!res.ok) showToast("Ayarlar geldi ama buluta bağlanamadı. İnternete bakıp yeniden dene.", { type: "error", duration: 5000 });
  else if (!state.config.authEmail) showToast(`${kisi} için ayarlar geldi. Bağlantılar, Gelişmiş altında ${kisi} giriş bilgisini de yaz.`, { duration: 6000 });
  else showToast(`Bu telefon ${kisi} olarak eşleşti.`, { type: "success", duration: 3600 });
}
eslestirKur(eslestirmeUygula);

// ================= API KEY LIVE STATUS (TOPBAR & SETTINGS) =================
let lastGeminiStatus = { state: "missing", message: "Girilmedi" };
let lastTmdbStatus = { state: "missing", message: "Girilmedi" };

function renderApiStatusIndicators() {
  if (!document.getElementById("settingsModal")?.classList.contains("hidden") && !ayarKapiAcik()) ayarlarCiz();
  const aiDot = document.getElementById("aiDot");
  const aiLabel = document.getElementById("aiLabel");
  if (aiDot && aiLabel) {
    aiLabel.textContent = "AI";
    if (lastGeminiStatus.state === "online") {
      aiDot.className = "status-dot online";
    } else if (lastGeminiStatus.state === "checking") {
      aiDot.className = "status-dot";
    } else if (lastGeminiStatus.state === "error") {
      aiDot.className = "status-dot error";
    } else {
      aiDot.className = "status-dot idle";
    }
  }

  const gemBadge = document.getElementById("geminiStatusBadge");
  if (gemBadge) {
    if (lastGeminiStatus.state === "online") {
      gemBadge.className = "badge green";
      gemBadge.textContent = "● Aktif";
    } else if (lastGeminiStatus.state === "checking") {
      gemBadge.className = "badge amber";
      gemBadge.textContent = "Test ediliyor...";
    } else if (lastGeminiStatus.state === "error") {
      gemBadge.className = "badge rose";
      gemBadge.textContent = "● Hatalı";
    } else {
      gemBadge.className = "badge";
      gemBadge.textContent = "Girilmedi";
    }
  }

  const tmdbBadge = document.getElementById("tmdbStatusBadge");
  if (tmdbBadge) {
    if (lastTmdbStatus.state === "online") {
      tmdbBadge.className = "badge green";
      tmdbBadge.textContent = "● Aktif";
    } else if (lastTmdbStatus.state === "checking") {
      tmdbBadge.className = "badge amber";
      tmdbBadge.textContent = "Test ediliyor...";
    } else if (lastTmdbStatus.state === "error") {
      tmdbBadge.className = "badge rose";
      tmdbBadge.textContent = "● Hatalı";
    } else {
      tmdbBadge.className = "badge";
      tmdbBadge.textContent = "Girilmedi";
    }
  }
}

// Anahtar kutularının köşesi: boşken "al" bağlantısı, doluyken "Aktif", servis anahtarı geri çevirdiyse "Hatalı".
const anahtarRet = {}; // { alan: geri çevrilen anahtar }
const anahtarBakildi = {}; // { alan: bu açılışta sorulan anahtar }
const ANAHTAR_SOR = {
  // OMDb günlük sınır dolunca da 401 döner; o anahtarın hatası değildir.
  omdbKey: async (k) => { const r = await fetch(`https://www.omdbapi.com/?i=tt0111161&apikey=${encodeURIComponent(k)}`); return r.status === 401 && !/limit/i.test(await r.text()); },
  platKey: async (k) => [401, 403].includes((await fetch("https://platprices.com/api/v2/account", { headers: { "X-API-Key": k } })).status),
  mdblistKey: async (k) => [401, 403].includes((await fetch(`https://api.mdblist.com/user?apikey=${encodeURIComponent(k)}`)).status),
  tavilyKey: async (k) => (await fetch("https://api.tavily.com/usage", { headers: { Authorization: `Bearer ${k}` } })).status === 401
};
function anahtarRozetleri() {
  document.querySelectorAll("[data-anahtar]").forEach(el => {
    const alan = el.dataset.anahtar, k = (state.config[alan] || "").trim(), ret = !!k && anahtarRet[alan] === k;
    el.dataset.al ||= el.textContent;
    el.dataset.adres ||= el.getAttribute("href");
    el.className = `badge ${ret ? "rose" : k ? "green" : "amber"}`;
    el.textContent = ret ? "● Hatalı" : k ? "● Aktif" : el.dataset.al;
    if (k && !ret) el.removeAttribute("href"); else el.setAttribute("href", el.dataset.adres);
  });
}
function anahtarlariSor() {
  anahtarRozetleri();
  Object.entries(ANAHTAR_SOR).forEach(async ([alan, sor]) => {
    const k = (state.config[alan] || "").trim();
    if (!k || anahtarBakildi[alan] === k) return;
    anahtarBakildi[alan] = k;
    try { anahtarRet[alan] = await sor(k) ? k : ""; } catch { anahtarBakildi[alan] = ""; } // İnternet yoksa hüküm verilmez, sonraki açılışta sorulur.
    anahtarRozetleri();
  });
}

async function verifyApiKeys() {
  const hasGem = !!(state.config.geminiKey || "").trim();
  const hasTmdb = !!(state.config.tmdbKey || "").trim();
  lastGeminiStatus = hasGem ? { state: "checking", message: "Test ediliyor..." } : { state: "missing", message: "Girilmedi" };
  lastTmdbStatus = hasTmdb ? { state: "checking", message: "Test ediliyor..." } : { state: "missing", message: "Girilmedi" };
  renderApiStatusIndicators();
  updateSettingsErrorBadge();

  const [gRes, tRes] = await Promise.all([
    hasGem ? testGeminiKey() : Promise.resolve({ ok: false, state: "missing", message: "Girilmedi" }),
    hasTmdb ? testTmdbKey() : Promise.resolve({ ok: false, state: "missing", message: "Girilmedi" })
  ]);
  lastGeminiStatus = gRes;
  lastTmdbStatus = tRes;
  renderApiStatusIndicators();
  return { gRes, tRes };
}

// ================= SETTINGS =================
function renderSecurityStatusInSettings() {
  const badge = document.getElementById("secStatusBadge");
  const setupBox = document.getElementById("secSetupBox");
  const activeBox = document.getElementById("secActiveBox");
  const faceCheck = document.getElementById("cfgFaceIdCheck");
  const faceNote = document.getElementById("faceIdSupportNote");
  if (!badge) return;
  if (state.security.lockEnabled && state.security.pinHash) {
    badge.textContent = state.security.faceIdEnabled ? "Face ID + PIN Aktif" : "PIN Kilidi Aktif";
    badge.className = "badge green";
    setupBox.classList.add("hidden");
    activeBox.classList.remove("hidden");
    const ozel = state.security.alan === "ozel";
    document.getElementById("secAlanBox").innerHTML = [["hepsi", "Bütün uygulama"], ["ozel", "Yalnız özel bölümler"]].map(([k, ad]) => `<button class="chip ${(k === "ozel") === ozel ? "active" : ""}" onclick="kilitAlani('${k}')">${ad}</button>`).join("");
    document.getElementById("secAlanSoz").textContent = ozel ? "Tahliller, harcamalar, Bana Özel, sürprizler, hediye defteri, silinenler ve yedek kilitlenir. Gerisi açık kalır." : "Uygulama her açılışta kilitli gelir.";
    const sure = document.getElementById("secDelayBox");
    if (sure) sure.innerHTML = KILIT_SURELERI.map(([sn, ad]) => `<button class="chip ${(state.security.lockDelay ?? 15) === sn ? "active" : ""}" onclick="setLockDelay(${sn});renderSecurityStatusInSettings()">${ad}</button>`).join("");
  } else {
    badge.textContent = "Kilit Kapalı";
    badge.className = "badge";
    setupBox.classList.remove("hidden");
    activeBox.classList.add("hidden");
  }
  const supported = isWebAuthnSupported();
  if (faceCheck) { faceCheck.disabled = !supported; faceCheck.checked = supported; }
  if (faceNote) {
    faceNote.textContent = supported
      ? "iPhone'da gerçek Face ID penceresini açar. PIN yedek kilit olarak kullanılır."
      : "Bu cihazda/tarayıcıda Face ID algılanmadı; sadece 4 haneli PIN kullanılabilir.";
  }
}

// Seçim yalnız ekranda durur, Kaydet'e basınca uygulanır.
let secilenProfil = "";
function selectProfile(p) {
  secilenProfil = p;
  document.getElementById("prof-alperen").className = "pick-btn" + (p === "alperen" ? " active-alperen" : "");
  document.getElementById("prof-zeynep").className = "pick-btn" + (p === "zeynep" ? " active-zeynep" : "");
  populateBottomTabSelectors();
  renderHiddenModuleToggles();
}

function openSettings() {
  document.getElementById("appVersionBadge").textContent = "v" + APP_VERSION;
  selectProfile(state.config.profile || "alperen");
  populateBottomTabSelectors();
  renderHiddenModuleToggles();
  applyAppIcon();
  const opVal = getAkisPanelOpacity();
  const opInp = document.getElementById("cfgAkisPanelOpacity");
  const opLbl = document.getElementById("cfgAkisPanelOpacityVal");
  if (opInp) opInp.value = String(opVal);
  if (opLbl) opLbl.textContent = `%${opVal} • ${opVal <= 5 ? "Tam Şeffaf" : (opVal <= 32 ? "Hafif Cam" : (opVal <= 58 ? "Orta Cam" : "Koyu Cam"))}`;
  renderAkisMuteListInSettings();
  document.getElementById("cfgMusicGym").value = state.config.appleMusicGym || "";
  document.getElementById("cfgMusicVolley").value = state.config.appleMusicVolleyball || "";
  document.getElementById("cfgRoom").value = state.config.room || "ARSLAN";
  document.getElementById("cfgFirebase").value = state.config.firebaseRaw || "";
  if (document.getElementById("cfgAuthEmail")) document.getElementById("cfgAuthEmail").value = state.config.authEmail || "";
  if (document.getElementById("cfgAuthPass")) document.getElementById("cfgAuthPass").value = state.config.authPass || "";
  document.getElementById("cfgTmdb").value = state.config.tmdbKey || "";
    if (document.getElementById("cfgOmdb")) document.getElementById("cfgOmdb").value = state.config.omdbKey || "";
    if (document.getElementById("cfgMdblist")) document.getElementById("cfgMdblist").value = state.config.mdblistKey || "";
    if (document.getElementById("cfgPlat")) document.getElementById("cfgPlat").value = state.config.platKey || "";
    if (document.getElementById("cfgMaps")) document.getElementById("cfgMaps").value = state.config.mapsKey || "";
    if (document.getElementById("cfgTavily")) document.getElementById("cfgTavily").value = state.config.tavilyKey || "";
  document.getElementById("cfgGemini").value = state.config.geminiKey || "";
  const ntfyOpenEl = document.getElementById("cfgNtfyTopic");
  if (ntfyOpenEl) ntfyOpenEl.value = state.config.ntfyTopic || "";
  document.getElementById("cfgPinInput").value = "";
  const diag = document.getElementById("cloudDiagBox");
  if (diag) diag.textContent = "";
  document.getElementById("yedekGeriBtn")?.classList.toggle("hidden", !localStorage.getItem("arslanlife_yedek_oncesi"));
  renderSecurityStatusInSettings();
  renderApiStatusIndicators();
  anahtarlariSor();
  ayarKapi();
  document.getElementById("settingsModal").classList.remove("hidden");
}

// Profil dokununca değişir; soruya hayır denirse eski seçim geri gelir (saveSettings).
function profilSec(p) {
  if (p === state.config.profile) return;
  selectProfile(p);
  saveSettings();
}
// Tek alanı yazınca kaydeder. Bulut bilgileri birlikte anlamlı olduğundan onlar düğmeyle kaydedilir.
const AYAR_ALAN = { cfgMusicGym: "appleMusicGym", cfgMusicVolley: "appleMusicVolleyball", cfgTmdb: "tmdbKey", cfgOmdb: "omdbKey", cfgMdblist: "mdblistKey", cfgPlat: "platKey", cfgTavily: "tavilyKey", cfgGemini: "geminiKey", cfgMaps: "mapsKey", cfgNtfyTopic: "ntfyTopic" };
function ayarKaydet(el) {
  const alan = AYAR_ALAN[el?.id];
  if (!alan) return;
  const deger = el.id === "cfgNtfyTopic" ? el.value.trim().replace(/^https?:\/\/ntfy\.sh\//i, "").replace(/^\/+/, "") : el.value.trim();
  if (deger === (state.config[alan] || "")) return;
  state.config[alan] = deger;
  saveLocal();
  pushPersonalToCloud(true);
  if (/Key$/.test(alan)) { verifyApiKeys(); anahtarlariSor(); anahtarYolla(); }
  if (alan === "tavilyKey" && deger) {
    aramaAnahtariDene(deger).then(() => showToast("Arama anahtarı çalışıyor.", { type: "success" }), () => showToast("Anahtar kaydedildi ama arama açılmadı. Eksik kopyalanmış olabilir.", { type: "error", duration: 5000 }));
    return;
  }
  if (alan === "mapsKey" && deger) {
    googleDene().then(() => showToast("Google Haritalar çalışıyor.", { type: "success" }), (h) => { if (navigator.onLine) { anahtarRet.mapsKey = deger; anahtarRozetleri(); } showToast(`Kaydettim ama Google açılmadı: ${h.message}`, { type: "error", duration: 8000 }); });
    return;
  }
  if (alan === "ntfyTopic") document.dispatchEvent(new Event("arslan:sira"));
  showToast("Kaydedildi.", { type: "success" });
}

function closeSettings() { document.getElementById("settingsModal").classList.add("hidden"); }

async function saveSettings() {
  const prevProfile = state.config.profile;
  let profilDegisti = secilenProfil && secilenProfil !== prevProfile;
  // Bulut hiç bağlanmamışsa ilk kurulumdur: girilenler seçilen kişinindir, taşınır.
  if (profilDegisti && (!kisiselVeriVar() || !(state.config.firebaseRaw || "").trim())) {
    state.config.profile = secilenProfil;
    profilDegisti = false;
  }
  if (profilDegisti) {
    const eski = profileDisplayName(prevProfile), yeni = profileDisplayName(secilenProfil);
    if (!confirm(`Bu telefon ${yeni} profiline geçsin mi?\n\n${eski} adına olan kayıtlar buluta yazılır ve bu telefondan kalkar, yerine ${yeni} kayıtları gelir. Ortak listeler değişmez.`)) { selectProfile(prevProfile); return; }
    const son = await pushPersonalToCloud(true);
    if (!son?.ok) { showToast(`${eski} kayıtları buluta yazılamadı, profil değişmedi. İnternet gelince tekrar dene.`, { type: "error", duration: 5000 }); selectProfile(prevProfile); return; }
    const kanal = document.getElementById("cfgNtfyTopic");
    if (kanal && kanal.value.trim() === (state.config.ntfyTopic || "")) kanal.value = "";
    profileGec(secilenProfil);
  }
  state.config.appleMusicGym = document.getElementById("cfgMusicGym").value.trim();
  state.config.appleMusicVolleyball = document.getElementById("cfgMusicVolley").value.trim();
  state.config.room = (document.getElementById("cfgRoom").value.trim() || "ARSLAN").replace(/\s+/g, "").toUpperCase();
  state.config.firebaseRaw = document.getElementById("cfgFirebase").value.trim();
  if (document.getElementById("cfgAuthEmail")) state.config.authEmail = document.getElementById("cfgAuthEmail").value.trim();
  if (document.getElementById("cfgAuthPass")) state.config.authPass = document.getElementById("cfgAuthPass").value;
  state.config.tmdbKey = document.getElementById("cfgTmdb").value.trim();
  if (document.getElementById("cfgOmdb")) state.config.omdbKey = document.getElementById("cfgOmdb").value.trim();
  if (document.getElementById("cfgMdblist")) state.config.mdblistKey = document.getElementById("cfgMdblist").value.trim();
  if (document.getElementById("cfgPlat")) state.config.platKey = document.getElementById("cfgPlat").value.trim();
  if (document.getElementById("cfgMaps")) state.config.mapsKey = document.getElementById("cfgMaps").value.trim();
  if (document.getElementById("cfgTavily")) state.config.tavilyKey = document.getElementById("cfgTavily").value.trim();
  state.config.geminiKey = document.getElementById("cfgGemini").value.trim();
  const ntfyEl = document.getElementById("cfgNtfyTopic");
  if (ntfyEl) state.config.ntfyTopic = ntfyEl.value.trim().replace(/^https?:\/\/ntfy\.sh\//i, "").replace(/^\/+/, "");
  saveLocal();
  renderBottomNav();
  const res = await initFirebase();
  flushOlaylar();
  const diag = document.getElementById("cloudDiagBox");
  if (!res.ok && state.config.firebaseRaw) {
    if (diag) { diag.style.color = "#fda4af"; diag.textContent = "⚠️ " + res.error; }
    return;
  }
  closeSettings();
  // Yeni profil temiz açılsın; kayıtları açılışta buluttan gelir.
  if (profilDegisti) { location.reload(); return; }
  updateHome();
  if (prevProfile !== state.config.profile) {
    renderSpor(); renderFilm(); renderMuzik();
    if (currentView === "ps5" && !isPs5EnabledForProfile()) showView("home");
    else if (isPs5EnabledForProfile()) { loadPs5Deals(false); if (currentView === "ps5") renderPs5(); }
  }
  pushPersonalToCloud(true);
  verifyApiKeys();
  showToast("Ayarlar kaydedildi!", { type: "success" });
}

async function runCloudDiagnostics() {
  state.config.room = (document.getElementById("cfgRoom").value.trim() || "ARSLAN").replace(/\s+/g, "").toUpperCase();
  state.config.firebaseRaw = document.getElementById("cfgFirebase").value.trim();
  if (document.getElementById("cfgAuthEmail")) state.config.authEmail = document.getElementById("cfgAuthEmail").value.trim();
  if (document.getElementById("cfgAuthPass")) state.config.authPass = document.getElementById("cfgAuthPass").value;
  state.config.tmdbKey = document.getElementById("cfgTmdb").value.trim();
  if (document.getElementById("cfgOmdb")) state.config.omdbKey = document.getElementById("cfgOmdb").value.trim();
  if (document.getElementById("cfgMdblist")) state.config.mdblistKey = document.getElementById("cfgMdblist").value.trim();
  if (document.getElementById("cfgPlat")) state.config.platKey = document.getElementById("cfgPlat").value.trim();
  if (document.getElementById("cfgMaps")) state.config.mapsKey = document.getElementById("cfgMaps").value.trim();
  if (document.getElementById("cfgTavily")) state.config.tavilyKey = document.getElementById("cfgTavily").value.trim();
  state.config.geminiKey = document.getElementById("cfgGemini").value.trim();
  saveLocal();
  const diag = document.getElementById("cloudDiagBox");
  if (diag) { diag.style.color = "#93c5fd"; diag.textContent = "🔍 Bulut, Gemini AI ve TMDB test ediliyor..."; }
  const [cloudRes, apiRes] = await Promise.all([diagnoseCloudConnection(), verifyApiKeys()]);
  const gIcon = apiRes.gRes.ok ? "🟢" : apiRes.gRes.state === "missing" ? "⚪" : "🔴";
  const tIcon = apiRes.tRes.ok ? "🟢" : apiRes.tRes.state === "missing" ? "⚪" : "🔴";
  if (diag) {
    diag.style.color = cloudRes.ok && (apiRes.gRes.ok || apiRes.gRes.state === "missing") ? "#6ee7b7" : "#fcd34d";
    diag.innerHTML = [
      `☁️ <b>Bulut:</b> ${escapeHtml(cloudRes.message)}`,
      `${gIcon} <b>Gemini AI:</b> ${escapeHtml(apiRes.gRes.message)}`,
      `${tIcon} <b>TMDB:</b> ${escapeHtml(apiRes.tRes.message)}`
    ].join("<br/>");
  }
}

async function activateLockFromSettings() {
  const pin = document.getElementById("cfgPinInput").value.trim();
  const wantFace = document.getElementById("cfgFaceIdCheck").checked;
  const ok = await setupSecurityLock(pin, wantFace);
  if (ok) {
    document.getElementById("cfgPinInput").value = "";
    renderSecurityStatusInSettings();
    showToast("Kilit aktif edildi!", { type: "success" });
  }
}

async function deactivateLockFromSettings() {
  if (!(await kimlikDogrula())) return;
  disableSecurityLock();
  renderSecurityStatusInSettings();
  showToast("Kilit kaldırıldı.");
}

async function kilitAlani(k) {
  if (k === (state.security.alan || "hepsi")) return;
  if (ozelKapali()) { ozelAc(() => kilitAlani(k)); return; }
  if (k === "ozel" && !(await kimlikDogrula())) return;
  setLockAlan(k);
  renderSecurityStatusInSettings();
}
document.addEventListener("arslan:kilit", () => {
  copCiz();
  if (currentView === "liste") renderSharedList();
  if (currentView === "jarvis") renderJarvis();
  if (currentView === "etkinlik") renderGise(); if (currentView === "takvim") renderEtkinlik();
  if (currentView === "ev") renderEv();
  if (currentView === "vucut") renderVucut();
});
function testLockNow() { closeSettings(); showLockScreen(true); }

async function syncAllNow() {
  const r1 = await pushSharedToCloud(true);
  const r2 = await pushPersonalToCloud(true);
  if (r1.ok && r2.ok) {
    showToast("Kişisel ve ortak tüm veriler bulutla eşitlendi!", { type: "success" });
  } else {
    showToast("Eşitleme başarısız: " + (r1.error || r2.error || "Test Et ile kontrol et."), { type: "error", duration: 4000 });
  }
}

function yedekGeriAl() {
  if (!confirm("Kişisel kayıtların yedeği yüklemeden önceki hâline dönsün mü? Ortak kayıtlarda yalnız silinmiş olanlar geri gelir.")) return;
  try { yedekYukle(JSON.parse(localStorage.getItem("arslanlife_yedek_oncesi"))); } catch { showToast("Telefonda yer yok, geri alınamadı.", { type: "error" }); return; }
  location.reload();
}

function exportBackup() {
  if (ozelKapali()) { ozelAc(exportBackup); return; }
  const blob = new Blob([JSON.stringify(yedekHazirla(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `arslanlife-yedek-${todayISO()}.json`;
  a.click();
  showToast("Yedek indirildi. Anahtar ve parolalar içinde yok.", { type: "success" });
}

function importBackup(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const y = JSON.parse(reader.result);
      if (!y || typeof y !== "object" || (!y.shared && !y.spor && !y.films)) throw new Error("yedek değil");
      const say = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted).length, sahip = y.config?.profile;
      const icerik = [[y.spor?.history, "antrenman"], [y.films, "film ve dizi"], [y.places, "mekan"], [y.shared?.expenses, "harcama"], [y.shared?.events, "etkinlik"], [y.personalNotes, "kişisel not"]].map(([l, ad]) => `• ${say(l)} ${ad}`).join("\n");
      const uyari = sahip && sahip !== state.config.profile ? `\n\nDikkat: bu yedek ${profileDisplayName(sahip)} profilinden. Kişisel kayıtlar da onunkiyle değişir.` : "";
      if (!confirm(`Bu yedekte:\n${icerik}${uyari}\n\nKişisel kayıtların bu yedekteki hâline döner. Ortak kayıtlarda yalnız silinmiş olanlar geri gelir; sonradan eklenenler ve eşinin değişiklikleri durur. Anahtarların ve kilidin değişmez, şimdiki hâlin bir kopyası telefonda saklanır.`)) return;
      yedekYukle(y);
      showToast("Yedek yüklendi, yenileniyor...", { type: "success" });
      setTimeout(() => location.reload(), 600);
    } catch (err) { showToast(err?.message === "yer" ? "Telefonda yer yok, yedek yüklenemedi. Hiçbir kayıt değişmedi." : "Bu dosya bir ArslanLife yedeği değil ya da yüklenemedi.", { type: "error" }); }
  };
  e.target.value = "";
  reader.readAsText(file);
}

async function forceAppUpdate() {
  saveLocal();
  const ind = document.getElementById("pullRefreshIndicator");
  if (ind) {
    ind.textContent = "↻ Güncelleniyor...";
    ind.classList.add("ready");
    ind.style.transition = "transform 0.2s ease, opacity 0.2s ease";
    ind.style.transform = "translate(-50%, calc(var(--safe-top) + 14px))";
    ind.style.opacity = "1";
  }
  try {
    if ("serviceWorker" in navigator && navigator.serviceWorker.getRegistrations) {
      const regs = await navigator.serviceWorker.getRegistrations();
      // Kayıt silinmez: silinirse telefonun bildirim izni de düşer.
      await Promise.all(regs.map(r => r.update().catch(() => {})));
    }
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k !== "arslanlife-gezi").map(k => caches.delete(k)));
    }
  } catch {}
  const cleanUrl = window.location.origin + window.location.pathname + "?v=" + Date.now();
  window.location.replace(cleanUrl);
}

// ================= IOS GESTURES =================
function isOverlayOpen() {
    return jarvisPencereAcik() || kkPanelAcik() || canliAcik() || sahneAcik() || yakinAcik() ||
      !document.getElementById("settingsModal").classList.contains("hidden") ||
      !document.getElementById("altModal").classList.contains("hidden") ||
      !!document.getElementById("anlatimModal") ||
      !document.getElementById("targetsModal").classList.contains("hidden") ||
      !document.getElementById("searchModal")?.classList.contains("hidden") ||
      !document.getElementById("toolsModal")?.classList.contains("hidden") ||
      !document.getElementById("workoutSummaryModal")?.classList.contains("hidden") ||
      !document.getElementById("barcodeModal")?.classList.contains("hidden") ||
      !document.getElementById("bookDetailModal")?.classList.contains("hidden") ||
      !document.getElementById("filmDetayModal")?.classList.contains("hidden") ||
      !document.getElementById("filmTam")?.classList.contains("hidden") ||
      !document.getElementById("errorLogModal")?.classList.contains("hidden") ||
      !document.getElementById("olayModal")?.classList.contains("hidden") ||
      !document.getElementById("lockScreen").classList.contains("hidden");
}

// Dokunuş bir oyunun, çizimin ya da açık bir pencerenin içindeyse sayfanın kendi hareketleri (yenileme, geri) karışmaz.
function oyunIci(el, pencere) {
  for (; el && el !== document.body && el.nodeType === 1; el = el.parentElement) {
    if (el.matches("canvas, input, textarea, select, .map-box, .leaflet-container, .lz, .od")) return true;
    const s = getComputedStyle(el);
    if (s.touchAction === "none" || (pencere && s.position === "fixed")) return true;
  }
  return false;
}
function initGestures() {
  const pullInd = document.getElementById("pullRefreshIndicator");
  let pulling = false, pStartY = 0, pStartX = 0, pullDist = 0;

  function resetPull() {
    pullInd.style.transition = "transform 0.22s ease, opacity 0.22s ease";
    pullInd.style.transform = "translate(-50%, -64px)";
    pullInd.style.opacity = "0";
    pullInd.classList.remove("ready");
    pullInd.textContent = "↓ Güncellemek için çek";
  }
  document.addEventListener("touchstart", (e) => {
    if (currentView !== "home" || e.touches.length !== 1 || isOverlayOpen()) return;
    const t = e.touches[0];
    if (window.scrollY <= 0 && t.clientX > 36 && !document.getElementById("kkPanel") && !oyunIci(e.target, true)) {
      pulling = true; pStartY = t.clientY; pStartX = t.clientX; pullDist = 0;
      pullInd.style.transition = "none";
    }
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!pulling || e.touches.length !== 1) return;
    if (currentView !== "home" || window.scrollY > 0) { pulling = false; resetPull(); return; }
    const t = e.touches[0];
    const dy = t.clientY - pStartY;
    const dx = Math.abs(t.clientX - pStartX);
    if (dy <= 0 || dx > dy * 0.8) { if (dy <= 0) { pullDist = 0; resetPull(); } return; }
    pullDist = dy;
    const clamped = Math.min(dy, 130);
    pullInd.style.transform = `translate(-50%, ${-64 + clamped * 0.85}px)`;
    pullInd.style.opacity = String(Math.min(1, clamped / 65));
    if (dy >= 105) { pullInd.classList.add("ready"); pullInd.textContent = "↻ Bırakınca güncellenecek"; }
    else { pullInd.classList.remove("ready"); pullInd.textContent = "↓ Güncellemek için çek"; }
  }, { passive: true });
  document.addEventListener("touchend", () => {
    if (!pulling) return;
    const go = currentView === "home" && pullDist >= 105;
    pulling = false; pullDist = 0;
    if (go) forceAppUpdate(); else resetPull();
  }, { passive: true });
  document.addEventListener("touchcancel", () => { pulling = false; pullDist = 0; resetPull(); }, { passive: true });

  const swipeInd = document.getElementById("swipeBackIndicator");
  let tracking = false, horiz = false, sX = 0, sY = 0, lX = 0, sTime = 0;
  function canGoBack() {
    if (!document.getElementById("lockScreen").classList.contains("hidden")) return false;
    return isOverlayOpen() || currentView !== "home";
  }
  function resetSwipe() {
    swipeInd.style.transition = "transform 0.2s ease, opacity 0.2s ease";
    swipeInd.style.transform = "translate(-56px, -50%)";
    swipeInd.style.opacity = "0";
    swipeInd.classList.remove("ready");
  }
  document.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1 || !canGoBack()) return;
    const t = e.touches[0];
    if (t.clientX <= 36 && !oyunIci(e.target, false)) {
      tracking = true; horiz = false;
      sX = t.clientX; sY = t.clientY; lX = t.clientX; sTime = Date.now();
      swipeInd.style.transition = "none";
    }
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!tracking || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - sX;
    const dy = Math.abs(t.clientY - sY);
    lX = t.clientX;
    if (!horiz) {
      if (dy > 18 && dy > dx) { tracking = false; resetSwipe(); return; }
      if (dx > 12 && dx > dy * 1.3) horiz = true;
    }
    if (horiz && dx > 0) {
      const clamped = Math.min(dx, 130);
      swipeInd.style.transform = `translate(${-56 + clamped * 0.62}px, -50%)`;
      swipeInd.style.opacity = String(Math.min(1, clamped / 70));
      swipeInd.classList.toggle("ready", dx >= 75);
    }
  }, { passive: true });
  document.addEventListener("touchend", () => {
    if (!tracking) return;
    const dx = lX - sX;
    const vel = dx / Math.max(1, Date.now() - sTime);
    const ok = horiz && (dx >= 75 || (dx >= 45 && vel > 0.35));
    tracking = false; horiz = false;
    resetSwipe();
    if (ok) goBack();
  }, { passive: true });
  document.addEventListener("touchcancel", () => { tracking = false; horiz = false; resetSwipe(); }, { passive: true });
}


// ================= iOS KEYBOARD & TYPING GUARD =================
let deferredPersonalSync = false;
let deferredSharedSync = false;

function isUserTyping() {
  const el = document.activeElement;
  if (!el) return false;
  const tag = (el.tagName || "").toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function hasUnsavedFormInput() {
  const viewEl = document.getElementById("view-" + currentView);
  if (!viewEl || viewEl.classList.contains("hidden")) return false;
  const fields = viewEl.querySelectorAll("input, textarea");
  for (const el of fields) {
    if (el.offsetParent === null) continue; // hidden inside collapsed box
    const t = (el.type || "text").toLowerCase();
    if (["file", "checkbox", "radio", "date", "month", "hidden", "button", "submit"].includes(t)) continue;
    const ph = (el.placeholder || "").toLowerCase();
    if (ph.includes("ara...") || ph.includes("ara ")) continue;
    if (el.closest(".set-row, .odak-satir")) continue; // workout sets auto-save on every keystroke
    if (String(el.value || "").trim().length > 0) return true;
  }
  return false;
}

function shouldDeferUiSync() {
  return isUserTyping() || isBeslenmeAiBusy() || hasUnsavedFormInput();
}

// iOS'ta klavye kapandıktan sonra (WebKit hatası) alt çubuk ekranın dibine dönmeyebiliyor: gerçek dip ölçülür, fark kadar kaydırılır.
// Hedef, tam ekran açılmış uygulamada ekranın boyu; öteki durumlarda bu yönde görülmüş en büyük pencere boyu.
let enBoy = 0, enEn = 0;
function altCubukOturt() {
  const nav = document.getElementById("bottomNav"), koc = document.getElementById("kocDock"), v = window.visualViewport;
  if (!nav) return;
  if (innerWidth !== enEn) { enEn = innerWidth; enBoy = 0; }
  enBoy = Math.max(enBoy, innerHeight);
  nav.style.transform = "";
  if (koc) koc.style.transform = "";
  if (document.body.classList.contains("kb-open") || isUserTyping() || (v && v.scale > 1.01) || innerWidth > innerHeight) return;
  const tamEkran = navigator.standalone === true && parseFloat(getComputedStyle(document.body).paddingTop) > 20;
  const hedef = tamEkran ? Math.max(enBoy, screen.height) : enBoy;
  const fark = Math.round(hedef - nav.getBoundingClientRect().bottom);
  const ustSinir = Math.max(160, Math.round((screen.height || innerHeight) * 0.65));
  if (fark > 8 && fark < ustSinir) {
    nav.style.transform = `translateY(${fark}px)`;
    if (koc && !koc.classList.contains("hidden")) koc.style.transform = `translateY(${fark}px)`;
  }
}
const cubukYokla = () => [0, 350, 900].forEach(ms => setTimeout(altCubukOturt, ms));

function initKeyboardGuard() {
  ["pageshow", "resize", "orientationchange", "scrollend"].forEach(o => window.addEventListener(o, cubukYokla, { passive: true }));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") cubukYokla(); });
  window.visualViewport?.addEventListener("resize", cubukYokla);
  document.addEventListener("focusout", () => setTimeout(cubukYokla, 330));
  cubukYokla();
  document.addEventListener("focusin", (e) => {
    const tag = (e.target?.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA") {
      document.body.classList.add("kb-open");
    }
  });
  document.addEventListener("focusout", () => {
    setTimeout(() => {
      if (!isUserTyping()) {
        document.body.classList.remove("kb-open");
        // Nudge iOS Safari fixed-layer compositor back to true bottom
        requestAnimationFrame(() => { window.scrollTo(window.scrollX, Math.max(0, window.scrollY)); cubukYokla(); });
        if (deferredPersonalSync && !shouldDeferUiSync()) {
          deferredPersonalSync = false;
          updateHome();
          if (currentView === "jarvis") renderJarvis();
    if (currentView === "spor") renderSpor();
    if (currentView === "beslenme") renderBeslenme();
    if (currentView === "vucut") renderVucut();
          if (currentView === "liste") renderSharedList();
    if (currentView === "beslenme") renderBeslenme();
    if (currentView === "muzik") renderMuzik();
          if (currentView === "muzik") renderMuzik();
          if (currentView === "film") renderFilm();
          if (currentView === "muzik") renderMuzik();
          if (currentView === "hava") renderHava();
        }
        if (deferredSharedSync && !shouldDeferUiSync()) {
          deferredSharedSync = false;
          if (currentView === "mekan") renderPlaces();
          if (currentView === "liste") renderSharedList();
    if (currentView === "muzik") renderMuzik();
          if (currentView === "muzik") renderMuzik();
          if (currentView === "seyahat") renderSeyahat();
          if (currentView === "akilliev") renderSmartHomeView();
    if (currentView === "ev") renderEv();
          if (currentView === "etkinlik") renderGise(); if (currentView === "takvim") renderEtkinlik();
    if (currentView === "kitap") renderKitap();
    if (currentView === "satinalma") satinCiz();
          renderHomeAlerts();
        }
      }
    }, 320);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", () => {
      const kbLikelyOpen = window.visualViewport.height < window.innerHeight - 130;
      if (kbLikelyOpen && isUserTyping()) document.body.classList.add("kb-open");
      else if (!kbLikelyOpen) document.body.classList.remove("kb-open");
    });
  }
}

// Wire callbacks
registerSporHooks({ updateHome, openSettings });
registerBeslenmeHook(() => {
  updateHome();
  if (currentView === "spor") renderSpor();
    if (currentView === "beslenme") renderBeslenme();
    if (currentView === "vucut") renderVucut();
});
registerMutfakHook(() => { if (currentView === "beslenme") renderBeslenme(); });
registerKiloHook(() => { updateHome(); if (currentView === "beslenme") renderBeslenme(); if (currentView === "vucut") renderVucut(); });
canliHook(() => currentView);
kilikHook(() => Boolean(state.spor.activeSession) || !evdeBekliyor());
setInterval(kilikYokla, 300000);
setTimeout(() => gizemHazirla().then(evDedikodu).catch(() => {}), 60000);
registerJarvisHooks({ onOpenModule: (mod) => openApp(mod), ekran: () => currentView, onMutate: () => { updateHome(); if (currentView !== "home" && currentView !== "jarvis") ekranCiz(currentView); } });
brifingBasla();
bildirimBasla(bildirimdenAc);
gelenKur(bildirimdenAc);
setTimeout(() => filmAcilis().then(n => { if (n) renderHomeAlerts(); }).catch(e => console.warn("Film:", e?.message)), 15000);
fisiltiHook(() => { renderHomeAlerts(); if (currentView === "jarvis") renderJarvis(); });
maceraHook(() => { renderHomeAlerts(); if (currentView === "jarvis") renderJarvis(); });
setTimeout(() => loadAkisFeed(false).catch(() => {}), 50000);
setTimeout(() => maceraHazirla().catch(() => {}), 30000);
setTimeout(ustalikHazirla, 20000);
// Tekrarlayan kayıtların önündeki günleri yazılır; bulut okunmadan yapılmaz, yoksa eşin sildiği gün geri gelir.
const seriHazirla = () => { if (window.__arslanTarama || !ortakHazir() || !serileriEsle()) return; saveLocal(); pushSharedToCloud(); renderHomeAlerts(); if (currentView === "etkinlik") renderGise(); if (currentView === "takvim") renderEtkinlik(); };
setTimeout(seriHazirla, 12000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") setTimeout(seriHazirla, 5000); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") setTimeout(ustalikHazirla, 4000); });
anlatanHook(() => { if (currentView === "home") renderHomeAlerts(); });
setTimeout(() => seyirHazirla().then(sayiHazirla).catch(() => {}), 45000);
yerHook((ekran, tur) => { openApp(ekran); if (tur === "market") setListMode("alisveris"); });
setInterval(() => { if (!document.hidden && currentView === "home" && !kkPanelAcik() && !canliAcik() && !document.activeElement?.matches("input,textarea")) updateHome(); }, 300000);
const evdeBekliyor = () => currentView === "home" && !kkPanelAcik() && !canliAcik() && !document.querySelector(".modal-backdrop:not(.hidden)") && !document.activeElement?.matches("input,textarea");
setTimeout(() => yerBak(evdeBekliyor), 2500);
document.addEventListener("visibilitychange", () => { if (!document.hidden) yerBak(evdeBekliyor); });
document.addEventListener("visibilitychange", () => { if (document.hidden) jarvisSirOrt(); });
setTimeout(() => sistemBak().then(renderHomeAlerts).catch(() => {}), 25000);
// registerAkisHooks artık akisYukle() içinde ilk açılışta bağlanır.
// Hava sonradan gelince gökyüzü, ev ve öneri cümlesi de yenilenir.
registerHavaHook(() => { renderHomeWeatherStrip(); if (evdeBekliyor()) renderHomeAlerts(); });
registerPs5Hook(renderHomeAlerts);
psIsKur(isleriYap);
registerBitkiHooks({ onChange: () => { renderEv(); renderSmartHomeView(); } });
registerSmartHomeTaskProvider(() => getSmartHomeAlerts());
registerEvHooks({ onReceiptSynced: () => { renderSharedList(); updateHome(); }, onSmartHomeUpdate: () => { renderHomeAlerts(); if (currentView === "liste") renderSharedList(); if (currentView === "akilliev") renderSmartHomeView(); } });
ikimizKancasi(renderIkimiz);
gezinmeKur({
  git: (g) => aramadanGit(g), ekran: () => currentView, engel: () => isOverlayOpen() || isUserTyping() || Boolean(state.spor.activeSession && currentView === "spor"),
  // Kardeşe geçmek geçmişe eklenmez: Geri, gruba nereden girildiyse oraya döner.
  kardes: (ekran) => { openApp(ekran); if (currentView === ekran) navHistory.pop(); }
});
ayarlarKur(() => ({ bulut: ["online", "error"].find(x => document.getElementById("syncDot")?.classList.contains(x)) || "", ai: lastGeminiStatus.state }));
// Oyun ekranı açıkken eşin hamlesi beş saniyede bir sunucudan yoklanır (tek okuma).
setInterval(() => { if (!document.hidden && /^oy(-|unlar$)/.test(kkPanelAdi() || "")) oyunTazele(); }, 5000);
yerDoluHaberi(() => showToast("Telefonda yer doldu, kayıt telefona yazılamadı. İnternet varken buluta gidiyor; internet yokken uygulamayı kapatma.", { type: "error", duration: 10000 }));
registerFirebaseCallbacks({
  onProfileReady: () => {
    try { ogunKutusuAl(); } catch (e) { console.warn("Öğün kutusu:", e); }
    try { if (tartiDenetle()) { updateHome(); if (currentView === "vucut") renderVucut(); } } catch (e) { console.warn("Tartı denetimi:", e); }
  },
  onSharedUpdate: () => {
    try { ogunKutusuAl(); } catch (e) { console.warn("Öğün kutusu:", e); }
    try { eslesmeIsle(); } catch (e) { console.warn("Eşleşme:", e); }
    try { seansIsle(); geceIsle(); } catch (e) { console.warn("Film:", e); }
    ortakPanelCiz();
    if (shouldDeferUiSync()) { deferredSharedSync = true; return; }
    if (currentView === "mekan") renderPlaces();
    if (currentView === "liste") renderSharedList();
    if (currentView === "muzik") renderMuzik();
    if (currentView === "seyahat") renderSeyahat();
    if (currentView === "akilliev") renderSmartHomeView();
    if (currentView === "ev") renderEv();
    if (currentView === "etkinlik") renderGise(); if (currentView === "takvim") renderEtkinlik();
    if (currentView === "film") filmEsitle();
    if (currentView === "ikimiz") renderIkimiz();
    if (currentView === "beslenme") renderBeslenme();
    renderHomeAlerts();
    updateSettingsErrorBadge();
    if (!document.getElementById("errorLogModal")?.classList.contains("hidden")) renderErrorLogModal();
  },
  onPersonalUpdate: () => {
      try { syncNutritionTargetsFromBodyIfAuto(); } catch {}
    if (shouldDeferUiSync()) { deferredPersonalSync = true; return; }
    updateHome();
    initHomeWeatherSilent();
    renderBottomNav();
    applyAppIcon();
    if (currentView === "spor") renderSpor();
    if (currentView === "beslenme") renderBeslenme();
    if (currentView === "vucut") renderVucut();
    if (currentView === "liste") renderSharedList();
    if (currentView === "muzik") renderMuzik();
    if (currentView === "film") filmEsitle();
    if (currentView === "muzik") renderMuzik();
    if (currentView === "hava") renderHava();
    if (currentView === "ps5") {
      if (isPs5EnabledForProfile()) renderPs5();
      else showView("home");
    }
  },
  onPartnerUpdate: () => {
    if (currentView === "film") filmEsitle();
  },
  onUykuKutusu: (ham) => {
    const res = uykuArkaPlandan(ham);
    if (!res.ok) { console.warn("Uyku kestirmesi:", res.msg); return; }
    updateHome();
    if (currentView === "vucut") renderVucut();
    showToast(res.msg, { type: "success", duration: 3800 });
  },
  onScaleInbox: ({ w, f, l, batch, sig }) => {
    const res = recordBodyCompositionBatch({ w, f, l, batch, source: "Apple Sağlık" });
    if (res?.supheli && state.meta?.tartiHataSig !== sig) {
      if (!state.meta) state.meta = {};
      state.meta.tartiHataSig = sig;
      saveLocal();
      updateHome();
      if (currentView === "vucut") renderVucut();
      showToast(res.msg, { type: "error", duration: 8000 });
    }
    if (res && res.ok) {
      if (!state.meta) state.meta = {};
      state.meta.lastScaleInboxSig = sig;
      saveLocal();
      pushPersonalToCloud(true);
      updateHome();
      if (currentView === "spor") renderSpor();
    if (currentView === "beslenme") renderBeslenme();
    if (currentView === "vucut") renderVucut();
      showToast("🔇 " + res.msg, { type: "success", duration: 3800 });
    } else if (res && !res.supheli && state.meta?.tartiHataSig !== sig) {
      // Okunamayan tartı sessiz kalmasın; aynı veri için yalnız bir kez söylenir.
      state.meta.tartiHataSig = sig;
      saveLocal();
      showToast(res.msg, { type: "error", duration: 6000 });
    }
  }
});


Object.assign(window, {
  nobetAc,
  kupaRafi: () => { openApp("ps5"); setPs5Tab("vitrin"); },
  yakinKapat, yakinGit, yakinOda, yakinSehir, yakinBitir, pencereAc, pencereKopyala, pencereKapat, pencereAdres, pencereTazele,
  jarvisDugmesi, yedekGeriAl,
  yuMod, yuSabitle, yuKonus, yuBastan, yuCizYeniden, yuUyku,
  openZamanCizgisi, closeZamanCizgisi, setOlayFilter,
  goHome, goBack, openApp, openTasksFromHome, nextZeynepLoveNote,
  // Akış
  uygulamaTara, hizYerAc, hataSil,
  disariAc, disariGoster, cesaretBul, cesaretKarar, sirBul, sirGittik, romaBul, zarfAc, zarfGonder, zarfIslem, kutlamaBul, kacisFiltre,
  paraAc, gezMenuFoto, menuAdet, menuNot, menuTemizle, menuKart, menuSoyle, etiketFoto, ulkeKural, paraHesap, bozukBul, olcuEkle, olcuSil,
  yakindaYenile, grEski, grAn, grOzet, grAc, grGit, grGeri, grYer, grFoto, grAyar, grNasil, grGun, grMuze, grKendi, grDinle, grDegis, grSil, grYenile, grHazirla, grBitti, grSaat, grEkle, grGunKur, grSehir, grSec, grTabak, grGelis, grMekan, grKur, grBilet,
  kkPanelAdi, muzeAc, muzeSec, muzeListe, muzeHazirla, muzeSure, muzeEser, muzeGordu, muzeDinle, muzeFoto, muzeSor, muzeOner, muzeOneriSec, muzeYenile,
  mirilAc, mirilBul, mirilCal, mirilSira, mirilSus, mirilBuldum, mirilKaydet, mirilListe, agacAc, agacTazele, agacSec, agacEkleAc, agacKisiEkle, agacKisiSil, agacSayfa, kahramanSec, kahramanKapat, kahramanSor, kahramanSes,
  akisKapakYap, akisMuhabirFoto, akisMuhabirYaz, akisMuhabirGonder, akisIsYap, akisGit, akisBirak, akisSure, akisKuralSoyle, akisPano, akisVideoAc, aiKotaAc, videoGunlukYaz, sporArsivle, sporArsivAc, akisSayiDinle, akisDevam, akisSohbet,
  toggleDynamicTheme,
  dunyamKim, dunyamUlke, dunyamSehir, dunyamSehirSil, dunyamIsaret, dunyamEkle, dunyamDoldur, dunyamAra, dunyamHazir, dunyamSehirAra, dunyamSec, dunyamListe, dunyamListeden, dunyamYakin, dunyamGittik, dunyamAc, dunyamRota, dunyamRotaAyar, dunyamRotaBul, dunyamOy, dunyamGeziyeCevir, geziTaslagi, kartCevir, kartGit, kartSev, kartYenile, kartBastan,
  hepsiGit, kardeseGit, ayarKapi, ayarKaydet, profilSec, bildirimAc,
  openSettings, closeSettings, saveSettings, selectProfile, runCloudDiagnostics,
  saveBottomTabsFromSettings, toggleHiddenModule, openGlobalSearch, closeGlobalSearch, runGlobalSearch, jumpFromSearch, selectAppIcon, eslestirGoster, eslestirOkut, eslestirKopyala, eslestirYapistir, eslestirKapat, copyShortcutUrl,
  activateLockFromSettings, deactivateLockFromSettings, testLockNow,
  syncAllNow, exportBackup, importBackup, forceAppUpdate,
  triggerFaceIdUnlock, lockKeyPress, triggerToastUndo,
  // Spor & Beslenme
  setSporTab, startWorkoutSession, quickLogActivity, hafifKaydet, hafifBasla, hafifBitir, updateActiveSet,
  openKoc, closeKoc, kocHizli, kocSor, kocGit, kocPuan, kocKisalt, kocSureKapat, kocVakit, kocDegistir, kocSonraya, kocKucult, kocSes, kocDinlen, kocSesAyarAcKapa, kocSesGucu, kocSesDene,
  kocSogumaBaslat, kocSogumaAdim, kocSogumaEkle, kocSogumaDurdur, kocDerinYorum,
  halSec, hareketSure, hareketOnay, hareketOynat, hareketGec, hareketGeri, hareketSes,
  odakYaz, odakAdim, odakBitti, odakDuzelt, odakSec, odakAdimAc, odakAdimSec, odakIsinma, odakListe, kocGitSonraki, setProgramSure, setGunHissi, hedefSec, hedefKaydet, hedefSil,
  tumKurAc, tumYaz, tumSec, tumKur, tumAyarAc, tumUst, tumKoru, tumBirak, adimKaydet,
  toggleActiveSetDone, rateActiveSet, setSessionMinutes, toggleSessionPain, setAdaptCardOpen, startDeloadWeek, stopDeloadWeek, snoozeDeloadWeek, editReturnDate, addSetToExercise, removeSetFromExercise,
  anlatimAc, anlatimKapat,
  openAltModal, closeAltModal, selectAltEncoded, applyCustomAlt,
  addExtraExercise, finishWorkoutSession, cancelWorkoutSession, closeWorkoutSummaryModal,
  deleteHistoryItem, startTimer, stopTimer, toggleTimerMute,
  openAppleMusic, openTargetsModal, setTargetsModalTab, closeTargetsModal, saveTargetsModal, onTargetProfileFormChange, autoCalcTargetsFromProfile,
  setMealDraftText, addWater, quickAddProteinShake, handleMealPhotoSelect, clearMealPhoto,
  analyzeAndAddMeal, addManualMeal, adjustMealQty, editMeal, deleteMeal, saveMealAsFavorite,
  addFavoriteMeal, removeFavoriteMeal, changeNutritionDate, toggleManualMealBox,
  openBarcodeScanner, startBarcodeCamera, closeBarcodeScanner, lookupBarcode,
  setMikroGorunum, toggleMikroHepsi, secMikro,
  kcalAyarUygula,
  halDegis, halGun, yarimDevam, yarimBitti, gosterFoto, gosterYap, dugmeleriOku, dugmelerHtml, dugmeCalistir, provaAyar, provaBasla, provaYaz, provaBitir, provaYine, bilgeGordum, canliFisilda, canliDugme,
  bitkiPencere, bitkiSuVer, bitkiHasta, bitkiTaburcu, hastaFoto, hastaHal, bitkiBalkon, bitkiTasindi, bitkiUst, bitkiEk, toprakTesti,
  bobEller, bobGit, bobTekrar, bobKararSor, bobEksikListeye, pazarlikSor, teklifSil, aletFoto, aletTik, aletKaydet, aletEkle, aletCikar, lunaBelirti, lunaNotYaz, lunaPaylas,
  cuzdanAc, cuzdanSerit, cuzdanCevap, cuzdanHedef, cuzdanYorum, ekstreSec, ekstreSifre, ekstreTik, ekstreGrup, ekstreAc, ekstreYerSor, ekstreKaydet, ekstreVazgec,
  defterIsle, defterHamAyir, defterSayfa, defterAc, defterBitir, defterTasi, defterDuzelt, defterKonu, defterGun, defterIsYap, defterOrtak, defterSil, defterGordum, defterGonder, defterToparla, kuluckaKoy, kuluckaSec, kuluckaBeklet,
  sepetKip, sepetAc, sepetSozKoy, sepetSarkiAra, sepetSarkiKoy, sepetFotoKoy, sepetCal, kokuSal, kokuSor, geceDe, kapiKalem, kapiGeri, kapiResimYaz, davaVar: () => Boolean(dava()), davaKarar, dubYaz, dubGul, tarafTut, falBak, kacakBul, kapiTemaDegis,
  rekorAc, rekorCal, rekorSus, rekorSarkiAra, rekorSarkiSec, kartAyi, gelisimSekme, kirmaSec, kirmaBirak, doluAlet, doluSec, doluSonra, kocHedef, itunesGetir, renderSpor,
  ocakHtml, ikiAsciAc, ikiAsciBasla, ikiAsciBitti, ikiAsciKapat, ikiAsciYedik, sofraYazi, sofraSaati, sofraKur, sofraBitti, sofraKaydir, sofraKapat, kurtarYazi, kurtar,
  isirikYazi, isirikYaz, aksamYedim, acikmaYedim, acikmaHaber, ikiTabakBak, ikiTabakAyar, ikiTabakYer, ikiTabakVazgec, ikiTabakYaz,
  setBarcodeGramsPreset, updateBarcodeGrams, confirmBarcodeMeal, handleNutritionLabelPhoto, scanBarcodeFromPhoto, toggleBarcodeTorch, updateBarcodeName, estimateBarcodeProductWithAI, mutfakPanel, mutfakPlanAyar, mutfakYemekAc, mutfakListeAc, mutfakMalzemeSec, planOlustur, planDegistir, planCikar, tarifGetir, yemekYendi, planListeyeEkle, dolapEksikEkle, dolapFotoEkle, dolapTemizle, dolapOner, dolapPlanaKoy, menuFoto, menuYendi, gunTurDegistir, gunAyarAc, setCesitAcik, togglePaylas, eseGonder, ogunKutusuAl, saveMealEdit, recalcMeal, copyYesterdayMeals, refreshNutritionCoach, askDytMia, askDytMiaQuick, clearDytMiaChat, adjustMealQty, adjustSleepForDate, setSleepCardOpen, vucutHepsiAc, vucutUyku, vucutOlcum, renderAkis, loadAkisFeed, openAkisDetail, getAkisPanelOpacity, setAkisPanelOpacity, toggleAkisNightMode, addAkisMutedWord, removeAkisMutedWord, openJarvisWithCard, selectBobProject, createBobProject, deleteBobProject, toggleBobMemoryPanel, setBobDraftText, clearBobPhoto, handleBobPhotoSelect, toggleBobVoiceInput, speakBobMessage, addBobMaterialsToShopping, askBobQuick, sendBobMessage,
  addMeasurement, deleteMeasurement, selectAnalyticsExercise, applyOverloadWeight,
  triggerBodySyncShortcut, tartiKabulEt, tartiUyariKapat, copyBackgroundScaleUrl, setBodyChartMetric, setBodyChartOverlay, setBodyChartRange, toggleBodyRollingAvg, toggleBodyMorningOnly, setBodyDayAggMode, generateBodyCoachBriefing, toggleBodyManualForm, setBodyMacroGoal, saveManualBodyLog, deleteBodyLog, handleZeppScreenshot, applyBodyMacrosToNutrition, setVucutDetay, sendSporCoachMessage, askSporCoachQuick, clearSporCoachChat,
  // Film
  flm, setFilmTab, filmDetayKapat, // Film düğmelerinin hepsi flm('ad', …) çağırır (js/film-veri.js).
  // Mekan
  setMekanTab, haritaTekrar, setPlaceStatusFilter, setPlaceFilterEncoded, fillPlaceFormWithGPS, fillPlaceFromMapLink,
  mekanForm, mekanAc, mekanPuan, simdiNereye, nereyeKapat, etkinlikForm, etkinlikTekrar, etkinlikAc,
  addPlace, togglePlaceStatus, editPlace, removePlace, locateNearMeOnMap, showOnMap,
  setDiscoverRadius, setDiscoverCategory, setDiscoverMode, setDiscoverCenterGPS,
  setDiscoverCenterManual, runDiscoverSearch, addDiscoveredToWishlist,
  // Liste
  completeTaskFromHome, setListDate, setTaskRangeMode, shiftTaskPeriod, toggleTaskForDate, setListMode, setTaskFilter, selectTaskAssignee,
  toggleRoutineForm, quickAddFrequentItem, addSharedItem, cycleItemAisle,
  cycleTaskAssignee, toggleSharedItem, editSharedItem, deleteSharedItem,
  clearCompletedShopping, moveOverdueTasksToToday, moveBacklogToToday,
  addRoutineTask, deleteRoutineTask, rutinDuzenle, dunkuRutin, onRoutineFreqChange, toggleSupermarketMode, shareShoppingWhatsApp,
  setKisiselSubTab, setKisiselNoteFilter, selectKisiselNoteTag, selectKisiselTaskTag,
  addPersonalNote, editPersonalNote, cyclePersonalNoteTag, deletePersonalNote, noteToTask, copyPersonalNotes,
  addPersonalTask, togglePersonalTask, editPersonalTask, deletePersonalTask, clearCompletedPersonalTasks,
  generatePersonalAiPlan, copyPersonalAiBox, clearPersonalAiBox,
  // Müzik
  setMuzikTab, setMusicStyle, setMusicLang, setMusicEra, setMusicArc, setGymSubtype, setMusicCount, setMusicHours, setFavMoodFilter, toggleBlindMode, revealBlindTrack, runMusicQuickScenario, renameMusicPlaylist, copyMusicPlaylist,
  kayitIste, kayitYapistir, unutulanAc, kanalGonder,
  tadimAc, tadimDevam, tadimKapat, tadimCal, tadimKarar, tadimGeri, tadimSevilenCal, ozDuzeltAc, ozDuzelt,
  ruhPanel, ruhAnla, ruhOzelKaydet, ruhOzelDuzelt, ruhOzelSil, gecisAc, gecisAyarla, yolAc, yolCiz, yolKal, yolDur, yolCal, yolListe, yolRuhYap,
  hazirBaslat, hazirKur, hazirDegistir, ruhSec, ruhCevap, yenilikDegistir, havuzDoldur, djSoyle, djKuralSil, haftalikAc,
  secMuzik, muzikSarkiMenu, muzikListeMenu, sanatciOnerme, antrenmanMuzigi, sanatciAc, muzikEkranOku, muzikEkranSec, muzikEkranKapat, muzikEkranKaydet, eslesmeBaslat, eslesmeOy, setMusicNote, setManualSearchQuery, generateMusicRecommendations, extendMusicPlaylist, generateCoupleBlend, generateSimilarPlaylist, replaceMusicTrack, dislikeMusicTrack, restoreDislikedTrack, loadHistoryPlaylist, deleteHistoryPlaylist, saveCurrentPlaylist, saveHistoryPlaylist, loadSavedPlaylist, renameSavedPlaylist, deleteSavedPlaylist, exportSavedPlaylistToAppleMusic, toggleFavoriteTrack, toggleCoupleTrack, saveShareToFavorites, addShareToCouple, sendTrackToPartner, dismissMusicShare, searchManualTrack, clearManualSearch, addManualSearchResult, exportToAppleMusicShortcut, playTrackPreview, togglePlaylistPreview, stepPlaylistPreview, stopPlaylistPreview,
  // Seyahat
  setSeyahatTab, selectTrip, toggleNewTripForm, createTrip, deleteTrip,
  addTripBooking, deleteTripBooking, editTripBooking, addItineraryItem, toggleItineraryItem, deleteItineraryItem,
  setPackingOwner, addPackingItem, applyPackingTemplate, generateSmartPackingList, applySmartPackingSuggestions, clearSmartPackingSuggestions, togglePackingItem, deletePackingItem,
  fetchLiveRates, updateFxAmountLive, updateFxCalc, swapFxCurrencies, sharePackingWhatsApp,
  // Ev & Araç
  setEvTab, setExpenseMonth, editCategoryBudget, handleBankScreenshotImport, handleReceiptPhotoImport, deleteExpenseItem, shareExpenseSummaryWhatsApp, addBill, toggleBillPaid, editBill, deleteBill, addVehicleItem, deleteVehicleItem,
  loadSmartHomeData, resetDeviceCare, editDeviceCareCycle, triggerLiveSmartHomeFetch, sendSmartHomeCommand, saveSmartHomePat, clearSmartHomePat, renderSmartHomeView, openSmartHomeConfirmModal, closeSmartHomeConfirmModal, confirmSmartHomeAction, completeSmartHomeTask, selectPetZeroPortion, setSmartHomeTrendMetric, evSahneAc, evSahneAdim, evSahneCalistir, evOdaSec, evOdaAdi, evOdaSupur, testNtfyNotification, openErrorLogModal, closeErrorLogModal, setErrorLogFilter, toggleNtfyErrorsSetting, triggerTestErrorLog, clearSharedErrorLogs, copyErrorLogReport,
  // Gişe, takvim ve vizyon
  giseBiletOku, giseKocFoto,
  setEtkinlikTab, setEventFilter, addEvent, editEvent, deleteEvent, exportEventToICS,
  loadNowPlayingTR, setVizyonSearch, planCinemaFromMovie, saveVizyonToFilmList, transferCinemaEventToFilm, transferRestaurantEventToPlace, dismissEventTransfer, shareEventWhatsApp,
  addSpecialDay, editSpecialDay, handleEventPhoto, editSpecialDayGift, deleteSpecialDay, addTimeCapsule, openTimeCapsule, deleteTimeCapsule,
  // Hava Durumu
  refreshWeather, useMyLocationWeather, searchWeatherCity,
  addWeatherLocationFromSearch, selectWeatherLocation, removeWeatherLocation,
  // v6.0 Yeni Özellikler (İlaç, Bitki, e-Nabız, Merak, Turnuva, Fiş/Hesap, Nabız, Hazine, Ankara, Menü, Alıntı)
  setAnalitikSubTab, setVucutSubTab,
  setSmartHomeSubTab, setSmartHomeTrendMetric, evSahneAc, evSahneAdim, evSahneCalistir, evOdaSec, evOdaAdi, evOdaSupur, sendCatSummaryNtfy,
  setIkimizSubTab, setPulseScoreDraft, submitCouplePulse, toggleHuntCreateForm, createTreasureHunt, submitHuntStageAnswer, deleteTreasureHunt,
  setCarkSubTab, startCoupleBracket, pickBracketChoice, resetCoupleBracket,
  updateBillSplitField, shareBillSplitWhatsApp,
  handleBookQuotePhoto, addBookQuoteManual, deleteBookQuote,
  setMedSymptomFilter, setMedSearchQuery, toggleMedAddForm, addMedicineManual, handleMedPhotoScan, editMedicineExpiry, deleteMedicine, toggleMedDose, saveMedDose, stopMedDose, openMedBox, editMedPlace, askMedSymptom, addMedToList, toggleTravelPouch, setPouchDays, pouchToSuitcase,
  togglePlantAddForm, addPlantManual, handleIdentifyPlantPhoto, handleLeafDoctorPhoto, logPlantAction, deletePlant,
  selectLabMarker, toggleLabPlain, explainLabNames, makeDoctorQuestions, copyDoctorQuestions, questionsToAppointment, toggleLabManualForm, toggleLabTextImport, addLabTestManual, saveLabDraft, cancelLabDraft, dropLabRow, handleLabPhotoImport, handleLabTextImport, deleteLabTest,
  // Kitaplık
  setKitapTab, setKitapFilter, setKitapSearch, toggleBookAddPanel, searchBooksOnline,
  addBookFromSearch, addBookManual, handleShelfPhotoSelect, toggleShelfCandidate, confirmShelfBooks,
  startBookIsbnCamera, stopBookIsbnCamera, lookupBookIsbn, openBookDetail, closeBookDetail,
  toggleBookOwned, setBookStatus, setBookYear, updateBookPage, rateBook, editBookLentTo, sendBookToPriceRadar,
  deleteBook, setBookAiTarget, setBookAiMode, generateBookRecommendations, addRecBookToWishlist,
  addRecBookToRadar, editBookGoal, refreshMissingBookCovers, editBookCoverUrl,
  // PS5 Radar
  setPs5Tab, psFotoOku,
  // Hızlı Araçlar, AI Koç & Aylık Karne
  openToolsModal, closeToolsModal, setToolsTab, addQuickCard, editQuickCard, copyQuickCard, deleteQuickCard,
  saveParkingPinGPS, clearParkingPin,   // JARVIS AI
  renderJarvis, askJarvisQuick, setJarvisDraft, toggleJarvisAutoSpeak, clearJarvisChat, handleJarvisPhotoSelect, clearJarvisPhoto, confirmJarvisSmartHomeCmd,
  // AI Komuta & Haftalık Özet
  dunyaDegis, dunyaYedik, dunyaEkle, dunyaSil, dunyaTarif, dunyaListe, dunyaBuyut, dunyaSec,
  oyunYap, oyunKaldir, oyunTelepati, oyunEmoji, oyunHarf, oyunHizBasla, oyunHizDokun, oyunHizYeter, oyunCizSec, oyunKalem, oyunCizGeri, oyunCizGonder, oyunCizTahmin, masaYap, masaFoto, macYap, prYap, kcYap, barYap, barFoto, oyunYuru, oyunHarita, labBasla, labYeter, labMiyav, labKat, gizemSec, gizemEle, gizemJoker, gizemGordum, kilikBirak, kilikGor, evYaz, evGrubuKarti,
  mutfakEller, mutfakAdim, mutfakSayac, mutfakSayacSil, mutfakBitir, mutfakYarim, kocCanli, canliDevam, canliKucult,
  pcHohla, pansiyonGec, pansiyonSehir, pansiyonKart, tmDiz, tmTikla, tmOdulYaz, tmOdulSec, tmOdulDegis, tmOdulKoy, tmOnay, teraziAc, tabakOner, mkTopla, mkBirak, uyariyaGit, gunDurumuYaz, calintiYap, evPostaCevap, evPostaSec, postaSec, lazerAc, lazerKapat, lazerTekrar, nobetSec, nobetBasla, nobetUyut, nobetBitir, ziyaretci, bodrumDokun, bodrumKol, bodrumDisko, bodrumListeye, filmAc, filmOynat, sayiAc, romanCevir, romanSonSec, romanPaylas, romanGonder, yarimYaz, evSula, evNotYaz, evMiknatis, cerceveBak, cerceveSil, cerceveEkle, jarvisYaptir, jarvisGonder, jarvisDinle, jarvisGeriAl, jarvisTekrar, jarvisPanel, jarvisNotEkle, jarvisNotDuzelt, jarvisNotSil, jarvisBrifingAyar, jarvisEvKapat, jarvisPencereAc, jarvisPencereKapat, jarvisUzmanAc, jarvisOnayla, jarvisVazgec, jarvisHedefSil, jarvisYetki, jarvisTakvimAl, jarvisTakvimSil, jarvisTakvimAd, jarvisSistemBak, jarvisKisiSil, jarvisAliskanlik, jarvisIstekKopyala, jarvisIstekSil, jarvisRandevuKaydet, jarvisRandevuSil, jarvisGunDegis, jarvisGunAc, jarvisDuzen, jarvisHuy, jarvisSurprizAdim, jarvisSurprizSil, kkCiz, sahneIste, sahneListe, sahneTakvim, sahneMuzik, sahneSil, sahneBaslat, sahneKapat, pazarlikIstek, pazarlikBaslat, pazarlikTakvim, birlesimYap, gozAc, gozYaz, gozUstlen, kkEseYaz, kalpGonder, kkPanel, kkPanelKapat, kkTam, kkIsBitir, kkBugune, kkAc, kkKime, kkIsEkle, kkUrunEkle, kkAlindi, kkFatura, kkYedim, kkSu, kkSpor, kkCal, canliAc, canliKapat, canliSessiz, canliKisik, canliKes, canliTemiz, canliYaz, canliKamera, canliUnut,
  sesIziBasla, sesIziSil, jarvisCagir: canliCagir, jarvisCiz: renderJarvis, etkinlikCiz: renderEtkinlik, jarvisAdYaz, jarvisSesSec, jarvisDilSil, jarvisAlan, jarvisAlanBak, kapiAc, kapiKapat, kapiKopyala, kapiDene, kapiDilSec, kodKarar, birakVazgec, birakYeni, isKap, kapBasla, etkinlikKunye,
  jarvisMaceraAc, jarvisFisiltiAc, fisiltiAl, fisiltiBitir, jarvisYerEkle, jarvisGelecek, jarvisKarar, maceraBitti, maceraDegistir, maceraIste, yerAc, yerSil: (id) => { yerSil(id); renderJarvis(); }, jarvisPanodan, aksamAc, aksamKapat, aksamYeni, aksamOy, aksamPlanla, tarifListeye, tarifSil, postaCevapla, postaGoruldu, jarvisUyariAyar, jarvisHatirlatmaSil, jarvisHatirlatmaKaydet, jarvisHatirlatmaDuzelt, jarvisRutinKaydet, jarvisRutinDuzelt, jarvisRutinSil,
  haftaKonus, aramadanSor, setLockDelay, renderSecurityStatusInSettings,
  aracSec, aracIsSec, aracKaydi, aracDuzenle, aracRenk, aracKaydet, aracEkle, aracSil, aracHatirlat, kararMod, kararIs, kararDuzen, kararYenile, kararEkle, kararCikar, kararFikir, kararCevir, kararTamam, parkAc, parkSec, parkFotoSec,
  okuBasla, okuBitir, okuSayfaAc, okuVazgec, okuKaydet, okuSec, kitapEkleAc, kitapKapakAc,
  ayAc, ayGit, ayGun, ustalikSec, ustalikOyla, ustalikGetir, ustalikBirak, ustalikYeniUc, ustalikYaptik, ustalikBaskaGun, ustalikBuAksam, ustalikFoto, ustalikFotoSil, ustalikBak,
  ucIs, ucSec, bugunGorunumDegistir, bdDevret, bdBitir, bdGun, bdGunEkle, bdNot, bdPanelBitir, bdTasi,
  hediyeEkle, hediyeDurum, hediyeSil, hediyeDefteriAc, dogumGunuEkle, dogumGunuGec,
  olayaGit, olayKalp, setOlayGun,
  bobAdim, bobAlet, bobOnceSonra,
  copGeri, copDaha, kkOzelBitir,
  ozelAc, kilitVazgec, kilitAlani, sesBasla, sesBitir, sesVazgec, sesGonder, sesCal,
  taraFoto, taraSayfaSil, taraBaslat, taraIlan, taraAc, taraKopyala, taraGonder, taraSil, uykuAdresKopyala,
  gelenAc, sessizYaz, haberTurYaz, bildirimPush, eyZaman, eySes, eySesSil, eyBirak, eyVazgec,
  toggleTripEdit, saveTripEdit, handleBookingPhoto, ikHal, ikSoz, planOlur, planBaska, sehirSec, tatHazirla, tatIsaretle, tatEkle, sozOku, geziPuan, geziAni, setPlantWatered, waterAllPlants, editVehicleItem, saveVehicleKm, vehicleDone, vehicleTypeChanged,
  addQuickExpense, toggleExpenseCategory, setExpenseCategory, saveExpenseEdit, toggleAllExpenses, handleBillPhoto, billKindChanged,
  anlikYedekAl, anlikYedekYukle, anlikYedekSil, bekleyenBulutGonder, onbellekTemizle, cakismaAc, cakismaSec, cakismaKapat, modulDisaAktar, ekranKullanimSifirla,
  temaSec, temaPanelCiz, yenilikAc, yenilikKapat, haptic, hapticAcik, hapticAyarla,
  watchElleKaydet, iosKestirmeKopyala, iosKopruPanelCiz,
  szAgriIkameSec, szTekElAdim, szDropsetEkle, szYorgunIndir, szTempoToggle, szKocTeshisCalistir,
  bzSuBildirimToggle, bzSuHizliEkle, bzOrucToggle, bzOrucBaslat, bzSikSec, bzDisariOnayla, bzDisariReddet, bzBarkodKiyasAktif, bzBarkodKiyasKapat,
  azUcusPaketAc, azUcusPaketIndir, azUcusPaketSil, azBesDkOzetDinle, azFilmeGit, azKitabaGit, azModalKapat,
  jzMakroGuncelle, jzMakroSec, jzAramaToggle, jzAramaYaz, jzSabitToggle, jzIcsIndir, jzKapsulTamam, jzKapsulErtele, jzBelgeKaydet, jzBelgeUyariKapat, jzMatrisKriterEkle, jzMatrisKriterSil, jzMatrisKriterAgirlik, jzMatrisSecenekEkle, jzMatrisSecenekSil, jzMatrisPuanVer, jzMatrisSifirla,
  psOturumSec,
  geziRotaKisalt, geziButceKaydet, geziHarcamaEkle, geziHarcamaSil, pnrKopyala, hazirlikToggle, geziAdimKaydet,
  bosAksamPlanla, yilOzetiAc, yilOzetiSlayt, yilOzetiKapat
});
kisaYolKur();
cizgiKur();
simgeKur();
yakinKur();
pencereKur();
kapiKur();
yolKur();
setTimeout(defterUyan, 9000);

initGestures();
initKeyboardGuard();
initSecurityListeners();
sesKur({ gorev: sesliGorevEkle, not: eseSesGeldi }, () => { if (currentView === "liste") renderSharedList(); else if (kkPanelAcik()) kkCiz(); else if (currentView === "jarvis") renderJarvis(); });
applyAppIcon();
temaUygula();
applyDynamicDayTheme();
veriKasaKur({
  gonder: () => { pushSharedToCloud(true); pushPersonalToCloud(true); },
  yenile: () => { updateHome(); ayarlarCiz(); }
});
document.addEventListener("arslan:spor-yenile", () => { if (currentView === "spor") renderSpor(); });
bzKancaKur({ ogunEkle, addWater, render: renderBeslenme, gunHedefi });
azKancaKur({ ekranaGit: (ekran, id) => { openApp(ekran); setTimeout(() => { if (ekran === "film") filmAcId(id); else if (ekran === "kitap") openBookDetail(Number(id) || id); }, 180); } });
setInterval(() => {
  applyDynamicDayTheme();
  if (document.visibilityState === "visible") { initHomeWeatherSilent(); fiyatYukle(); }
}, 15 * 60 * 1000);
trackPassiveSleepActivity();
setTimeout(() => fiyatYukle(), 8000); // bulut bağlantısı kurulduktan sonra
loadSmartHomeData(false);
window.__arslanAcildi();
hizAcilis();
taramaKur({ hazirla: akisYukle, ekran: () => currentView, goster: showView, ciz: (ad) => (ad === "home" ? updateHome() : ekranCiz(ad)), ps5: isPs5EnabledForProfile });
window.__onArslanRuntimeError = (entry) => syncLocalErrorsToShared(entry);
setTimeout(() => syncLocalErrorsToShared(), 1500);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    applyDynamicDayTheme();
    trackPassiveSleepActivity();
    initHomeWeatherSilent();
    loadSmartHomeData(false);
  }
});
window.addEventListener("online", () => initHomeWeatherSilent());
document.addEventListener("pointerdown", () => trackPassiveSleepActivity(), { passive: true });
if (!(state.config.firebaseRaw || "").trim()) merakTasi();
updateHome();
initHomeWeatherSilent();
sonYerKur({
  ekran: () => currentView, panel: kkPanelAdi,
  sekmeler: { spor: sporYeri, vucut: vucutYeri, liste: listeYeri, ev: evYeri, muzik: muzikYeri, seyahat: seyahatYeri, takvim: takvimYeri, ikimiz: ikimizYeri, kitap: kitapYeri, mekan: mekanYeri, akilliev: akillievYeri }
});
sonYereDon();
if (typeof window.__flushBootQueue === "function") window.__flushBootQueue();
initFirebase().then(() => { loadSmartHomeData(false); ps5BulutGeldi(); return flushOlaylar(); }).catch(() => {});
verifyApiKeys();
loadPs5Deals(false);
handleShortcutDeepLink();
// Gişe: bilet listesi, yaklaşan biletlerin görüntüsü (kapıda internet aranmaz) ve maç günleri açılışı bekletmeden iner.
setTimeout(() => { giseYukle(); uzakKur(); biletTemizle(); biletIndir(); }, 6000);
if ("serviceWorker" in navigator) {
  // Modüller sayfa yüklendikten sonra çalışabilir: load olayı geçmişse beklemeden kaydedilir.
  const swKaydet = () => navigator.serviceWorker.register("./sw.js").catch(() => {});
  if (document.readyState === "complete") swKaydet(); else window.addEventListener("load", swKaydet);
}
