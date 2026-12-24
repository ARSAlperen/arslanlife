import { aramaAnahtariDene } from "./internet.js?v=8.75.0";
import { olayGitKur, olayaGit, olayKalp, setOlayGun, openZamanCizgisi, closeZamanCizgisi, setOlayFilter, flushOlaylar } from "./olaylar.js?v=8.75.0";
import {
  NAV_MODULES, state, saveLocal, profileDisplayName, todayISO, escapeHtml,
  merakTasi, kisiselVeriVar, profileGec, yedekHazirla, yedekYukle
} from "./state.js?v=8.75.0";
import {
  showToast, triggerToastUndo
} from "./ui.js?v=8.75.0";
import {
  testNtfyNotification, notifyDailyUrgentOnce
} from "./notify.js?v=8.75.0";
import {
  syncLocalErrorsToShared, updateSettingsErrorBadge, openErrorLogModal, closeErrorLogModal, setErrorLogFilter, toggleNtfyErrorsSetting, triggerTestErrorLog, clearSharedErrorLogs, copyErrorLogReport, renderErrorLogModal
} from "./diagnostics.js?v=8.75.0";
import {
  testGeminiKey, testTmdbKey
} from "./gemini.js?v=8.75.0";
import {
  registerFirebaseCallbacks, initFirebase, pushSharedToCloud, pushPersonalToCloud, diagnoseCloudConnection
} from "./firebase.js?v=8.75.0";
import { bildirimBasla } from "./bildirim.js?v=8.75.0";
import { eslestirKur, eslestirGoster, eslestirOkut, eslestirKopyala, eslestirYapistir, eslestirKapat } from "./eslestir.js?v=8.75.0";
import { taraFoto, taraSayfaSil, taraBaslat, taraIlan, taraAc, taraKopyala, taraGonder, taraSil } from "./tarayici.js?v=8.75.0";
import { eyZaman, eySes, eySesSil, eyBirak, eyVazgec, eseSesGeldi } from "./eseyaz.js?v=8.75.0";
import { sesKur, sesBasla, sesBitir, sesVazgec, sesGonder, sesCal } from "./sesnot.js?v=8.75.0";
import { aramaKur, openGlobalSearch, closeGlobalSearch, runGlobalSearch, jumpFromSearch, aramadanSor } from "./arama.js?v=8.75.0";
import {
  isWebAuthnSupported, setupSecurityLock, disableSecurityLock, kimlikDogrula, setLockDelay, setLockAlan, ozelAc, ozelKapali, kilitVazgec, KILIT_SURELERI, showLockScreen, triggerFaceIdUnlock, lockKeyPress, initSecurityListeners
} from "./security.js?v=8.75.0";
import {
  openKoc, closeKoc, kocHizli, kocSor, kocGit, kocPuan, kocKisalt, kocSureKapat, kocVakit, kocDegistir, kocSonraya, kocKucult, kocSes
} from "./koc.js?v=8.75.0";
import { halSec, hareketSure, hareketOnay, hareketOynat, hareketGec, hareketGeri, hareketSes } from "./hareket.js?v=8.75.0";
import { getGunProgrami } from "./program.js?v=8.75.0";
import {
  odakYaz, odakAdim, odakBitti, odakDuzelt, odakSec, odakAdimAc, odakAdimSec, odakIsinma, odakListe, kocGitSonraki
} from "./odak.js?v=8.75.0";
import {
  registerSporHooks, getWeeklyStats, getWeeklyStreak, trackPassiveSleepActivity, getWeeklySleepStats, recordSleepFromShortcut, uykuArkaPlandan, uykuAdresKopyala, adjustSleepForDate, setSleepCardOpen, vucutHepsiAc, vucutUyku, vucutOlcum, setProgramSure, setGunHissi, hedefSec, hedefKaydet, hedefSil, renderSpor, renderVucut, setSporTab, startWorkoutSession, quickLogActivity, hafifKaydet, hafifBasla, hafifBitir, updateActiveSet, toggleActiveSetDone, rateActiveSet, setSessionMinutes, toggleSessionPain, setAdaptCardOpen, startDeloadWeek, stopDeloadWeek, snoozeDeloadWeek, editReturnDate, addSetToExercise, removeSetFromExercise, openAltModal, closeAltModal, selectAltEncoded, applyCustomAlt, addExtraExercise, finishWorkoutSession, cancelWorkoutSession, closeWorkoutSummaryModal, deleteHistoryItem, startTimer, stopTimer, kocDinlen, toggleTimerMute, addWeight, openAppleMusic, openTargetsModal, setTargetsModalTab, closeTargetsModal, saveTargetsModal, onTargetProfileFormChange, autoCalcTargetsFromProfile, addMeasurement, deleteMeasurement, selectAnalyticsExercise, applyOverloadWeight, setAnalitikSubTab, setVucutSubTab, recordWeightFromShortcut, recordBodyComposition, recordBodyCompositionBatch, triggerBodySyncShortcut, copyBackgroundScaleUrl, setBodyChartMetric, setBodyChartOverlay, setBodyChartRange, toggleBodyRollingAvg, toggleBodyMorningOnly, setBodyDayAggMode, generateBodyCoachBriefing, toggleBodyManualForm, setBodyMacroGoal, saveManualBodyLog, deleteBodyLog, handleZeppScreenshot, applyBodyMacrosToNutrition, setVucutDetay, sendSporCoachMessage, askSporCoachQuick, clearSporCoachChat
} from "./spor.js?v=8.75.0";
import {
  registerBeslenmeHook, gunHedefi, gunTurDegistir, gunAyarAc, renderBeslenme, syncNutritionTargetsFromBodyIfAuto, isBeslenmeAiBusy, tabakOner, setMealDraftText, getDayNutrition, setNutritionDateToday, addWater, quickAddProteinShake, handleMealPhotoSelect, clearMealPhoto, analyzeAndAddMeal, addManualMeal, adjustMealQty, editMeal, deleteMeal, saveMealAsFavorite, addFavoriteMeal, removeFavoriteMeal, changeNutritionDate, toggleManualMealBox, openBarcodeScanner, startBarcodeCamera, closeBarcodeScanner, lookupBarcode, setBarcodeGramsPreset, updateBarcodeGrams, confirmBarcodeMeal, handleNutritionLabelPhoto, scanBarcodeFromPhoto, toggleBarcodeTorch, updateBarcodeName, estimateBarcodeProductWithAI, setCesitAcik, togglePaylas, eseGonder, ogunKutusuAl, saveMealEdit, recalcMeal, copyYesterdayMeals, refreshNutritionCoach, askDytMia, askDytMiaQuick, clearDytMiaChat
} from "./beslenme.js?v=8.75.0";
import { setMikroGorunum, toggleMikroHepsi, secMikro } from "./mikro.js?v=8.75.0";
import { sanatciAc, muzikEkranOku, muzikEkranSec, muzikEkranKapat, muzikEkranKaydet, eslesmeBaslat, eslesmeOy, eslesmeIsle, yeniCikanTazele, kapakTamamla } from "./dj.js?v=8.75.0";
import { favoriTani, hazirBaslat, hazirKur, hazirDegistir, ruhSec, ruhCevap, yenilikDegistir, havuzDoldur, havuzHazirla, havuzEk, djSoyle, djKuralSil, haftalikKur, haftalikAc } from "./dinle.js?v=8.75.0";
import { tadimAc, tadimDevam, tadimKapat, tadimCal, tadimKarar, tadimGeri, tadimSevilenCal, ozDuzeltAc, ozDuzelt } from "./tanima.js?v=8.75.0";
import { ruhPanel, ruhAnla, ruhOzelKaydet, ruhOzelDuzelt, ruhOzelSil, gecisAc, gecisAyarla, yolAc, yolCiz, yolKal, yolDur, yolCal, yolListe, yolRuhYap } from "./yolculuk.js?v=8.75.0";
import { kayitIste, kayitYapistir, unutulanAc, kanalGonder, konserTazele, konserEkle } from "./kayit.js?v=8.75.0";
import { registerMutfakHook, mutfakPanel, mutfakPlanAyar, mutfakYemekAc, mutfakListeAc, mutfakMalzemeSec, planOlustur, planDegistir, planCikar, tarifGetir, yemekYendi, planListeyeEkle, dolapEksikEkle, dolapFotoEkle, dolapTemizle, dolapOner, dolapPlanaKoy, menuFoto, menuYendi } from "./mutfak.js?v=8.75.0";
import { registerKiloHook, kcalAyarUygula } from "./kilo.js?v=8.75.0";
import {
  registerJarvisHooks, renderJarvis, askJarvisQuick, setJarvisDraft, toggleJarvisAutoSpeak, clearJarvisChat, handleJarvisPhotoSelect, clearJarvisPhoto, confirmJarvisSmartHomeCmd, openJarvisWithCard,
  jarvisYaptir, jarvisGonder, jarvisDinle, jarvisGeriAl, jarvisTekrar, jarvisPanodan, jarvisPaylas, jarvisSirOrt, jarvisKarar, jarvisOnayla, jarvisVazgec, jarvisEvKapat, jarvisPencereAc, jarvisPencereKapat, jarvisPencereAcik,
  jarvisUzmanAc
} from "./jarvis.js?v=8.75.0";
import { ps5Oyna, ps5OynaNot, ps5OynaBitir } from "./ps5.js?v=8.75.0";
import { copCiz, copGeri, copDaha } from "./cop.js?v=8.75.0";
import { kkOzelBitir } from "./anaekran.js?v=8.75.0";
import { hediyeEkle, hediyeDurum, hediyeSil } from "./hediye.js?v=8.75.0";
import { hediyeDefteriAc, jarvisPanel, jarvisNotEkle, jarvisNotDuzelt, jarvisNotSil, jarvisBrifingAyar, jarvisUyariAyar, jarvisHatirlatmaSil, jarvisRutinKaydet, jarvisRutinDuzelt, jarvisRutinSil, jarvisHedefSil, jarvisYetki, jarvisTakvimAl, jarvisTakvimSil, jarvisTakvimAd, jarvisSistemBak, jarvisKisiSil, jarvisAliskanlik, jarvisIstekKopyala, jarvisIstekSil, jarvisRandevuKaydet, jarvisRandevuSil, jarvisGunDegis, jarvisGunAc, jarvisDuzen, jarvisHuy, jarvisSurprizAdim, jarvisSurprizSil, jarvisMaceraAc, jarvisFisiltiAc, jarvisYerEkle, jarvisGelecek } from "./jarvis-panel.js?v=8.75.0";
import { postaCiz, postaCevapla, postaGoruldu, sistemBak, sistemUyarilari } from "./jarvis-beyin.js?v=8.75.0";
import { randevuUyarilari } from "./randevu.js?v=8.75.0";
import { aksamAc, aksamKapat, aksamYeni, aksamOy, aksamPlanla, aksamCiz } from "./aksam.js?v=8.75.0";
import { gunSatiri } from "./gun-akisi.js?v=8.75.0";
import { tarifListeye, tarifSil } from "./mutfak.js?v=8.75.0";
import { kokpitCiz, klasikDegistir, klasikMi, kutuKullan, jarvisHali, kkEseYaz, kalpGonder, kkCiz, ortakPanelCiz, kkPanel, kkPanelKapat, kkPanelAcik, kkTam, kkIsBitir, kkBugune, kkAc, kkKime, kkIsEkle, kkUrunEkle, kkAlindi, kkFatura, kkYedim, kkSu, kkSpor, kkCal } from "./anaekran.js?v=8.75.0";
import { bugunGorunumDegistir, bdDevret, bdBitir, bdGun, bdGunEkle, bdNot, bdPanelBitir, bdTasi } from "./buzdolabi.js?v=8.75.0";
import { yuMod, yuSabitle, yuKonus, yuBastan, yuCizYeniden, yuUyku } from "./yasayan-ev.js?v=8.75.0";
import { sehirYaz } from "./sehir.js?v=8.75.0";
import { anlatanHook, anlatanSatirlari, seyirHazirla } from "./anlatan.js?v=8.75.0";
import { sahneIste, sahneListe, sahneTakvim, sahneMuzik, sahneSil, sahneBaslat, sahneKapat, sahneAcik, pazarlikIstek, pazarlikBaslat, pazarlikTakvim } from "./sahne.js?v=8.75.0";
import { lazerAc, lazerKapat, lazerTekrar, nobetSec, nobetBasla, nobetUyut, nobetBitir } from "./ev-oyun.js?v=8.75.0";
import { ziyaretci, bodrumDokun, bodrumKol, bodrumDisko, bodrumListeye, filmAc, filmOynat } from "./ev-sir.js?v=8.75.0";
import { sayiHazirla, sayiAc, romanCevir, romanSonSec, romanPaylas, romanGonder, yarimYaz } from "./roman.js?v=8.75.0";
import { evSula, evNotYaz, evMiknatis, cerceveBak, cerceveSil, cerceveEkle } from "./ev-esya.js?v=8.75.0";
import { pcHohla } from "./pencere.js?v=8.75.0";
import { pansiyonGec, pansiyonSehir, pansiyonKart } from "./pansiyon.js?v=8.75.0";
import { tmDiz, tmTikla, tmOdulYaz, tmOdulSec, tmOdulDegis, tmOdulKoy, tmOnay } from "./tombala.js?v=8.75.0";
import { teraziAc } from "./terazi.js?v=8.75.0";
import { mkTopla, mkBirak } from "./miknatis.js?v=8.75.0";
import { kutlamaBak, calintiYap, evPostaCevap } from "./ev-hayat.js?v=8.75.0";
import { suruklemeKur, gunDurumuYaz, birlesimYap, gozAc, gozYaz, gozUstlen } from "./birlestir.js?v=8.75.0";
import { mutfakEller, mutfakAdim, mutfakSayac, mutfakSayacSil, mutfakBitir, mutfakYarim, kocCanli } from "./eller.js?v=8.75.0";
import { dunyaDegis, dunyaYedik, dunyaEkle, dunyaSil, dunyaTarif, dunyaListe, dunyaBuyut, dunyaSec } from "./dunya.js?v=8.75.0";
import { oyunSatiri, oyunTelepati, oyunEmoji, oyunHarf, oyunHizBasla, oyunHizDokun, oyunHizYeter, oyunCizSec, oyunKalem, oyunCizGeri, oyunCizGonder, oyunCizTahmin, oyunYuru, oyunHarita } from "./oyunlar.js?v=8.75.0";
import { gizemHazirla, gizemSec, gizemEle, gizemJoker, gizemSatiri, gizemGordum } from "./gizem.js?v=8.75.0";
import { kilik, kilikHook, kilikYokla, kilikBirak, kilikGor } from "./kostum.js?v=8.75.0";
import { evYaz, evDedikodu, evGrubuKarti } from "./konusan-ev.js?v=8.75.0";
import { haftaKonus, canliAc, canliKapat, canliAcik, canliSessiz, canliKisik, canliYaz, canliKamera, canliUnut, canliDevam, canliKucult, canliHook } from "./canli.js?v=8.75.0";
import { deneyUyarisi } from "./dedektif.js?v=8.75.0";
import { maceraHook, maceraHazirla, maceraBitti, maceraDegistir, maceraIste, maceraSatiri } from "./macera.js?v=8.75.0";
import { fisiltiHook, fisiltiAl, fisiltiBitir, fisiltiSatiri } from "./fisilti.js?v=8.75.0";
import { yerHook, yerBak, yerAc, yerSil, yerCiz } from "./yer.js?v=8.75.0";
import { brifingBasla } from "./brifing-kur.js?v=8.75.0";
import {
  renderAkis, loadAkisFeed, generateMoreAkisCards, setAkisFilter, toggleAkisSavedView, toggleAkisSaveCard, openAkisDetail, closeAkisDetail, shareAkisCard, dislikeAkisCard, scrollAkisNext, resetAkisTasteProfile, repairAkisCardImage, toggleAkisTopicBar, requestAkisTopic, clearAkisTopic, handleAkisCardTap, toggleAkisLikeCard, getAkisPanelOpacity, setAkisPanelOpacity, registerAkisHooks, setAkisTopicTab, toggleAkisPinTopic, convertLinkOrTextToAkisCard, setAkisMode, toggleAkisLast6h, selectPinnedAkisTopic, dismissSharedAkisCard, openAkisShareSheet, closeAkisShareSheet, sendAkisCardToPartner, openAkisTransferSheet, closeAkisTransferSheet, transferAkisCardTo, askJarvisAboutAkisCard, openAkisGlossary, closeAkisGlossary, toggleAkisNightMode, addAkisMutedWord, removeAkisMutedWord, renderAkisMuteListInSettings, handleAkisBack, akisGit, akisDil, akisBirak, akisSure, akisPano, akisKonu, akisKonuEkle, akisKanal, akisKopyala, akisVideoDokun, akisYan, akisGecmis, akisSec, akisOku, akisTumu, akisSuz, akisDinleKart, akisTakip, akisIstek
} from "./akis.js?v=8.75.0";
import { akisSayiDinle, akisTahmin, akisTahminSonuc, akisDevam, akisDesteYeni, akisAt, akisSohbet, akisTavsan, akisIn, akisTavsanPaylas, akisDugum } from "./akis-dergi.js?v=8.75.0";
import { akisKapakYap, akisMuhabirFoto, akisMuhabirYaz, akisMuhabirGonder, akisUydurma, akisZaman, akisUlke, akisKitapYazdir, akisKitapPaylas, akisIsYap } from "./akis-ek.js?v=8.75.0";
import {
  bobAdim, bobAlet, bobOnceSonra, selectBobProject, createBobProject, deleteBobProject, toggleBobMemoryPanel, setBobDraftText, clearBobPhoto, handleBobPhotoSelect, toggleBobVoiceInput, speakBobMessage, addBobMaterialsToShopping, askBobQuick, sendBobMessage
} from "./ustabob.js?v=8.75.0";
import {
  filmBaska, filmBasla, filmBitti, filmDaha, filmAraAc, filmSuzAc, filmDetay, filmDetayKapat,
  getCurrentFilmTab, renderFilm, setFilmTab, setFilmRecMode, setFilmRecMood, setFilmRecMaxMin, setFilmRecPlatform, toggleFilmHiddenGem, toggleFilmFilters, toggleFilmBlindMode, revealFilmBlindCard, setFilmListFilter, setFilmPlatformFilter, setFilmListQuery, setFilmListSort, toggleOwnedPlatform, openFilmTrailer, refreshAllMissingFilmMeta, clearFilmSearch, searchTMDB, searchTMDBPerson, addFilmManualEncoded, saveFilm, updateFilmRate, toggleFilmFavorite, setFilmStatus, toggleFilmStatus, removeFilm, sendFilmToPartner, respondFilmShare, runFilmQuickScenario, findSimilarFilms, getRecommendations, replaceFilmRec, loadTrending, spinTonightWheel, startTonightDuel, pickDuelWinner, resetTonightPicker, refreshFilmMeta, stepTvProgress, getUpcomingTvAlerts, dizileriTazele, setTasteMode, setTasteFilter, dismissCoupleMatchBanner, rateTasteCard, wantTasteCard, skipTasteCard, undoTasteCard, resetTasteSkipped, getCoupleFilmMatches
} from "./film.js?v=8.75.0";
import {
  renderPlaces, setMekanTab, haritaTekrar, setPlaceStatusFilter, setPlaceFilterEncoded, fillPlaceFormWithGPS, fillPlaceFromMapLink, mekanForm, mekanAc, mekanPuan, simdiNereye, nereyeKapat, addPlace, togglePlaceStatus, editPlace, removePlace, locateNearMeOnMap, showOnMap, setDiscoverRadius, setDiscoverCategory, setDiscoverMode, setDiscoverCenterGPS, setDiscoverCenterManual, runDiscoverSearch, addDiscoveredToWishlist
} from "./mekan.js?v=8.75.0";
import {
  detectAisle, getPendingTasks, renderHomePendingTasks, registerSmartHomeTaskProvider, completeTaskFromHome, renderSharedList, setListDate, setTaskRangeMode, shiftTaskPeriod, toggleTaskForDate, setListMode, setTaskFilter, selectTaskAssignee, toggleRoutineForm, quickAddFrequentItem, addSharedItem, cycleItemAisle, cycleTaskAssignee, toggleSharedItem, editSharedItem, deleteSharedItem, clearCompletedShopping, moveOverdueTasksToToday, ucIs, ucSec, moveBacklogToToday, addRoutineTask, deleteRoutineTask, rutinDuzenle, dunkuRutin, onRoutineFreqChange, toggleSupermarketMode, shareShoppingWhatsApp, setKisiselSubTab, setKisiselNoteFilter, selectKisiselNoteTag, selectKisiselTaskTag, addPersonalNote, editPersonalNote, cyclePersonalNoteTag, deletePersonalNote, noteToTask, copyPersonalNotes, addPersonalTask, togglePersonalTask, editPersonalTask, deletePersonalTask, clearCompletedPersonalTasks, clearPersonalAiBox, copyPersonalAiBox, generatePersonalAiPlan
, sesliGorevEkle } from "./liste.js?v=8.75.0";
import {
  renderMuzik, setMusicNote, setManualSearchQuery, setMuzikTab, secMuzik, muzikSarkiMenu, muzikListeMenu, sanatciOnerme, antrenmanListesi, setMusicStyle, setMusicLang, setMusicEra, setMusicArc, setGymSubtype, setMusicCount, setMusicHours, setFavMoodFilter, toggleBlindMode, revealBlindTrack, runMusicQuickScenario, renameMusicPlaylist, copyMusicPlaylist, generateMusicRecommendations, extendMusicPlaylist, generateCoupleBlend, generateSimilarPlaylist, replaceMusicTrack, dislikeMusicTrack, restoreDislikedTrack, loadHistoryPlaylist, deleteHistoryPlaylist, saveCurrentPlaylist, saveHistoryPlaylist, loadSavedPlaylist, renameSavedPlaylist, deleteSavedPlaylist, exportSavedPlaylistToAppleMusic, toggleFavoriteTrack, toggleCoupleTrack, saveShareToFavorites, addShareToCouple, sendTrackToPartner, dismissMusicShare, searchManualTrack, clearManualSearch, addManualSearchResult, exportToAppleMusicShortcut, playTrackPreview, togglePlaylistPreview, stepPlaylistPreview, stopPlaylistPreview
} from "./muzik.js?v=8.75.0";
import {
  renderSeyahat, setSeyahatTab, geziTaslagi, selectTrip, toggleNewTripForm, createTrip, deleteTrip, addTripBooking, deleteTripBooking, addItineraryItem, toggleItineraryItem, deleteItineraryItem, setPackingOwner, addPackingItem, applyPackingTemplate, generateSmartPackingList, applySmartPackingSuggestions, clearSmartPackingSuggestions, togglePackingItem, deletePackingItem, fetchLiveRates, updateFxAmountLive, updateFxCalc, swapFxCurrencies, sharePackingWhatsApp, setMenuTransCurrency, handleMenuTranslatorPhoto,
  toggleTripEdit, saveTripEdit, handleBookingPhoto
} from "./seyahat.js?v=8.75.0";
import { dunyamKim, dunyamUlke, dunyamSehir, dunyamSehirSil, dunyamIsaret, dunyamEkle, dunyamDoldur, dunyamAra, dunyamHazir, dunyamSehirAra, dunyamSec, dunyamListe, dunyamListeden, dunyamYakin, dunyamGittik, dunyamAc, dunyamRota, dunyamRotaAyar, dunyamRotaBul, dunyamOy, dunyamGeziyeCevir } from "./dunyam.js?v=8.75.0";
import { kartCevir, kartGit, kartSev, kartYenile, kartBastan } from "./dunyam-kart.js?v=8.75.0";
import { aracSec, aracIsSec, aracKayitSec, aracKaydi, aracDuzenle, aracRenk, aracKaydet, aracEkle, aracSil, aracHatirlat, editVehicleItem, saveVehicleKm, vehicleDone, vehicleTypeChanged, addVehicleItem, deleteVehicleItem } from "./arac.js?v=8.75.0";
import { kararMod, kararIs, kararDuzen, kararYenile, kararEkle, kararCikar, kararFikir, kararCevir, kararTamam } from "./karar.js?v=8.75.0";
import { renderHepsi, hepsiGit, seritCiz, kardeseGit, gezinmeKur } from "./gezinme.js?v=8.75.0";
import { ayarlarKur, ayarlarCiz, ayarKapi, ayarKapiAcik, bildirimAc, bildirimPush, sessizYaz, haberTurYaz } from "./ayarlar.js?v=8.75.0";
import { renderIkimiz, ikHal, ikSoz, planOlur, planBaska } from "./ikimiz.js?v=8.75.0";
import { sehirSec, tatHazirla, tatIsaretle, tatEkle, sozOku, geziPuan, geziAni } from "./gezi-kapak.js?v=8.75.0";
import {
  renderEv, setEvTab, setExpenseMonth, kestirmeHarcama, editCategoryBudget, handleBankCsvImport, handleBankScreenshotImport, handleReceiptPhotoImport, registerEvHooks, deleteExpenseItem, shareExpenseSummaryWhatsApp, addBill, toggleBillPaid, editBill, deleteBill, getUpcomingEvAlerts, loadPriceWatchData, radarLinkYaz, radarYapistir, getPriceWatchAlerts, searchProductCandidates, clearRadarCandidates, toggleManualRadarForm, selectProductCandidate, addManualPriceWatch, editPriceWatchTarget, deletePriceWatch, loadSmartHomeData, getSmartHomeAlerts, resetDeviceCare, editDeviceCareCycle, setSmartHomeSubTab, setSmartHomeTrendMetric, evSahneAc, evSahneAdim, evSahneCalistir, evOdaSec, evOdaAdi, evOdaSupur, sendCatSummaryNtfy, triggerLiveSmartHomeFetch, sendSmartHomeCommand, saveSmartHomePat, clearSmartHomePat, renderSmartHomeView, openSmartHomeConfirmModal, closeSmartHomeConfirmModal, confirmSmartHomeAction, completeSmartHomeTask, selectPetZeroPortion,
  addQuickExpense, toggleExpenseCategory, setExpenseCategory, handleBillPhoto, billKindChanged
} from "./ev.js?v=8.75.0";
import {
  renderEtkinlik, setEtkinlikTab, ikimizKancasi, etkinlikForm, etkinlikAc, setEventFilter, addEvent, editEvent, deleteEvent, exportEventToICS, getUpcomingEventAlerts, loadNowPlayingTR, setVizyonSearch, planCinemaFromMovie, saveVizyonToFilmList, transferCinemaEventToFilm, transferRestaurantEventToPlace, dismissEventTransfer, shareEventWhatsApp, addSpecialDay, editSpecialDay, handleEventPhoto, editSpecialDayGift, dogumGunuEkle, dogumGunuGec, deleteSpecialDay, addTimeCapsule, openTimeCapsule, deleteTimeCapsule, setIkimizSubTab, setPulseScoreDraft, submitCouplePulse, toggleHuntCreateForm, createTreasureHunt, submitHuntStageAnswer, deleteTreasureHunt, loadAnkaraRadarData, addAnkaraRadarKeyword, removeAnkaraRadarKeyword, addAnkaraEventToAgenda
} from "./etkinlik.js?v=8.75.0";
import {
  registerHavaHook, renderHava, refreshWeather, useMyLocationWeather, searchWeatherCity, addWeatherLocationFromSearch, selectWeatherLocation, removeWeatherLocation, initHomeWeatherSilent, renderHomeWeatherStrip
} from "./hava.js?v=8.75.0";
import { checkSundaySummaryBanner } from "./komuta.js?v=8.75.0";
import {
  registerPs5Hook, isPs5EnabledForProfile, loadPs5Deals, setPs5Tab, setPs5DealFilter, ps5Daha, setPs5DealSearch, togglePs5HideAddOns, togglePs5IgnoredBox, togglePs5OwnedBox, markPs5DealOwned, ignorePs5Deal, unignorePs5Deal, bulkAddPs5Owned, setPs5RecGenre, setPs5RecPace, addPs5Game, addPs5GameFromDeal, editPs5Game, togglePs5Owned, deletePs5Game, addPs5Release, deletePs5Release, findPs5ReleaseDate, getPs5DealAlerts, generatePs5Recommendations, renderPs5
} from "./ps5.js?v=8.75.0";
import {
  openToolsModal, closeToolsModal, setToolsTab, addQuickCard, editQuickCard, copyQuickCard, deleteQuickCard, saveParkingPinGPS, clearParkingPin, setCarkSubTab, startCoupleBracket, pickBracketChoice, resetCoupleBracket, updateBillSplitField, shareBillSplitWhatsApp, parkAc, parkSec, parkFotoSec
} from "./araclar.js?v=8.75.0";
import {
  okuBasla, okuBitir, okuSayfaAc, okuVazgec, okuKaydet, okuSec, kitapEkleAc, kitapKapakAc, renderKitap, setKitapTab, setKitapFilter, setKitapSearch, toggleBookAddPanel, searchBooksOnline, addBookFromSearch, addBookManual, handleShelfPhotoSelect, toggleShelfCandidate, confirmShelfBooks, startBookIsbnCamera, stopBookIsbnCamera, lookupBookIsbn, openBookDetail, closeBookDetail, toggleBookOwned, setBookStatus, setBookYear, updateBookPage, rateBook, editBookLentTo, sendBookToPriceRadar, deleteBook, setBookAiTarget, setBookAiMode, generateBookRecommendations, addRecBookToWishlist, addRecBookToRadar, editBookGoal, refreshMissingBookCovers, editBookCoverUrl, handleBookQuotePhoto, addBookQuoteManual, deleteBookQuote
} from "./kitap.js?v=8.75.0";
import {
  setMedSymptomFilter, setMedSearchQuery, toggleMedAddForm, addMedicineManual, handleMedPhotoScan, editMedicineExpiry, deleteMedicine, toggleMedDose, saveMedDose, stopMedDose, getExpiringMedicineAlerts
} from "./ilac.js?v=8.75.0";
import {
  registerBitkiHooks, togglePlantAddForm, addPlantManual, handleIdentifyPlantPhoto, handleLeafDoctorPhoto, logPlantAction, deletePlant, getPlantAlerts,
  setPlantWatered, waterAllPlants
} from "./bitki.js?v=8.75.0";
import {
  selectLabMarker, toggleLabManualForm, toggleLabTextImport, addLabTestManual, saveLabDraft, cancelLabDraft, dropLabRow, handleLabPhotoImport, handleLabTextImport, deleteLabTest
} from "./enabiz.js?v=8.75.0";


const APP_VERSION = "8.75.0 (24 Ara 07:26 — Eşe saatli ya da sesli not, bildirim türleri, bildirimden kayda, park satırı)"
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
  if (klasikMi()) jarvisPencereAc(); else canliAc();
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
  // Basılı tutunca bulunduğun ekranın üstünde yazışma penceresi gelir; klasik ana ekranda dokunmak da onu açar.
  items.splice(2, 0, { id: "canli", icon: kilik()?.ikon || (klasikMi() ? "🤖" : "🎙️"), label: "JARVIS" });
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


// ================= COUPLE MATCH (ORTAK FILM & MEKAN) =================
function renderHomeMatchStrip() {
  const strip = document.getElementById("homeMatchStrip");
  const txt = document.getElementById("homeMatchText");
  if (!strip || !txt) return;
  const films = getCoupleFilmMatches();
  const places = (state.places || []).filter(p => !p.deleted && p.status === "wishlist");
  if (!films.length && !places.length) {
    strip.classList.add("hidden");
    return;
  }
  const parts = [];
  if (films.length) parts.push(`${films.length} Ortak Film`);
  if (places.length) parts.push(`${places.length} Gidilecek Mekan`);
  txt.textContent = `💑 ${parts.join(" • ")}`;
  strip.classList.remove("hidden");
}

function openMatchModal() {
  const m = document.getElementById("matchModal");
  const body = document.getElementById("matchModalBody");
  if (!m || !body) return;
  const films = getCoupleFilmMatches();
  const places = (state.places || []).filter(p => !p.deleted && p.status === "wishlist");
  body.innerHTML = `
    <div style="margin-bottom:12px;">
      <div class="row" style="margin-bottom:6px;">
        <span style="font-weight:700;font-size:14px;">🎬 İkinizin de İzlemek İstediği (${films.length})</span>
        <button class="btn btn-xs btn-ghost" onclick="closeMatchModal();openApp('film');">Filme Git →</button>
      </div>
      ${films.length ? films.slice(0, 8).map(f => `
        <div class="list-item"><span style="font-size:13px;font-weight:600;">🎬 ${escapeHtml(f.title)}</span><span class="badge">${escapeHtml(f.year || "")}</span></div>`).join("")
        : `<div class="muted">İkinizin ortak "İzleyeceğim" filmi henüz yok.</div>`}
    </div>
    <div>
      <div class="row" style="margin-bottom:6px;">
        <span style="font-weight:700;font-size:14px;">🍽️ Ortak Gidilecek Mekanlar (${places.length})</span>
        <button class="btn btn-xs btn-ghost" onclick="closeMatchModal();openApp('mekan');">Mekana Git →</button>
      </div>
      ${places.length ? places.slice(0, 8).map(p => `
        <div class="list-item"><span style="font-size:13px;font-weight:600;">📍 ${escapeHtml(p.name)}</span><span class="muted">${escapeHtml(p.category || "")}</span></div>`).join("")
        : `<div class="muted">Henüz gidilecek mekan eklenmemiş.</div>`}
    </div>`;
  m.classList.remove("hidden");
}

function closeMatchModal() {
  document.getElementById("matchModal")?.classList.add("hidden");
}

// ================= HOME MODULE VISIBILITY (HIDE/SHOW) =================
function renderHiddenModuleToggles() {
  const box = document.getElementById("cfgHomeModuleToggles");
  if (!box) return;
  const hidden = new Set(state.config.hiddenModules || []);
  box.innerHTML = getAvailableNavModules().map(m => {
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
const TR_WEEKDAYS = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
function formatAlertDateTR(isoDate) {
  if (!isoDate || typeof isoDate !== "string") return "";
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
  if (Number.isNaN(d.getTime())) return "";
  return `${m[3]}.${m[2]} ${TR_WEEKDAYS[d.getDay()]}`;
}

let uyariListesi = [];
const UYARI_SEKME = { ev: setEvTab, etkinlik: (t) => { setEventFilter("yaklasan"); setEtkinlikTab(t); }, ikimiz: setIkimizSubTab, akilliev: setSmartHomeSubTab, film: setFilmTab, ps5: setPs5Tab, liste: setListMode, seyahat: setSeyahatTab, mekan: setMekanTab, kitap: setKitapTab };
// Yaklaşan satırına dokununca ilgili sayfanın doğru sekmesi açılır ve o kayıt ekrana getirilip parlatılır.
function uyariyaGit(i) {
  const a = uyariListesi[i];
  if (a) kaydaGit(a.git || [a.kind || "home"]);
}
olayGitKur((g) => kaydaGit(g));
// sabir: kaydın ekrana gelmesi için deneme sayısı. Bildirimle açılan uygulamada kayıt buluttan sonra gelir.
function kaydaGit([ekran, sekme, kayit, taslak], sabir = 8) {
  if (taslak) setJarvisDraft(taslak);
  if (ekran === "araclar") openToolsModal(sekme);
  else openApp(ekran);
  if (ekran === "jarvis") {
    if (sekme) jarvisPanel(sekme);
  } else if (sekme) UYARI_SEKME[ekran]?.(sekme);
  if (!kayit) return;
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
  if (ekran === "zaman") { openZamanCizgisi(); return; }
  if (once.tarih) { setTaskRangeMode("gun"); setListDate(once.tarih); }
  if (once.gezi) selectTrip(once.gezi);
  if (once.ay) setExpenseMonth(once.ay);
  if (once.film) { setFilmListFilter("Tümü"); setFilmPlatformFilter("Tümü"); setFilmListQuery(once.film); }
  if (ekran === "mekan" && kayit) { setPlaceStatusFilter("Tümü"); setPlaceFilterEncoded(encodeURIComponent("Tümü")); }
  if (once.kisisel) { setKisiselSubTab(once.kisisel); setKisiselNoteFilter("Tümü"); }
  kaydaGit([ekran, sekme, kayit], sabir);
  if (once.kitap) openBookDetail(once.kitap);
}
aramaKur({ kayda: (g) => aramadanGit(g), sor: (soz) => { openApp("jarvis"); askJarvisQuick(soz); } });

function renderHomeAlerts() {
  postaCiz();
  aksamCiz();
  gunSatiri();
  yerCiz();
  const mk = document.getElementById("maceraKart");
  if (mk) mk.innerHTML = fisiltiSatiri() + oyunSatiri() + gizemSatiri() + maceraSatiri() + anlatanSatirlari();
  const card = document.getElementById("homeAlertsCard");
  const list = document.getElementById("homeAlertsList");
  if (!card || !list) return;
  const alerts = [...getUpcomingEvAlerts(), ...getUpcomingTvAlerts(), ...getUpcomingEventAlerts(), ...getPs5DealAlerts(), ...getPriceWatchAlerts(), ...getExpiringMedicineAlerts(), ...getPlantAlerts(), ...randevuUyarilari(), ...deneyUyarisi(), ...sistemUyarilari()];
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
  if (!sirali.length) { card.classList.add("hidden"); return; }
  card.classList.remove("hidden");
  list.innerHTML = sirali.slice(0, 6).map((a, i) => {
    const dateLabel = formatAlertDateTR(a.date);
    return `
    <div class="home-task-row" style="cursor:pointer;gap:6px;" onclick="uyariyaGit(${i})">
      <div style="flex:1;min-width:0;">
        <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
          ${a.icon} ${escapeHtml(a.title || a.text || "")}
        </div>
        ${dateLabel ? `<div style="font-size:11px;color:var(--muted);margin-top:2px;">${escapeHtml(dateLabel)}</div>` : ""}
      </div>
      ${a.actionTaskKey
        ? `<button type="button" class="btn btn-xs btn-green" onclick="event.stopPropagation();completeSmartHomeTask('${escapeHtml(a.actionTaskKey)}','${escapeHtml(a.deviceKey || "")}','${escapeHtml(a.title)}')">✅ Yaptım</button>`
        : `<span class="badge ${a.urgent ? "rose" : "cyan"}" style="flex-shrink:0;">${escapeHtml(a.badge || "")}</span>`}
    </div>`;
  }).join("");
}

function updateHome() {
  const now = new Date();
  const ws = getWeeklyStats();
  const advice = getGunProgrami();
  document.getElementById("todayDateBadge").textContent = now.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" });
  const isZeynepProfile = (state.config?.profile || "alperen") === "zeynep";
  document.getElementById("roomBadge").textContent = `${profileDisplayName()} • ${state.config.room || "ARSLAN"}`;
  const wSec = document.getElementById("homeWorkoutSection");
  if (wSec) wSec.classList.toggle("hidden", isZeynepProfile);
  renderZeynepLoveStrip();
  document.getElementById("homeNextTitle").textContent = state.spor.activeSession
    ? `Devam Eden: ${state.spor.activeSession.title}`
    : (advice.rest ? "Bugün dinlen" : `Günün programı: ${advice.title}`);
  document.getElementById("homeQuotaSummary").textContent = `Bu hafta: ${ws.doneTotal}/${ws.goalTotal} hedef tamamlandı`;
  const pct = Math.min(100, Math.round((ws.doneTotal / (ws.goalTotal || 1)) * 100));
  document.getElementById("homeProgressBar").style.width = pct + "%";

  const { totals } = getDayNutrition(todayISO());
  const nt = gunHedefi();
  const macroEl = document.getElementById("homeMacroText");
  const homeKcalBar = document.getElementById("homeKcalBar");
  if (homeKcalBar) {
    const tK = nt.kcal || 2200;
    const dNut = getDayNutrition(todayISO());
    const pctK = Math.min(100, Math.round(((dNut?.totals?.kcal || 0) / (tK || 1)) * 100));
    homeKcalBar.style.width = `${pctK}%`;
    const isZ = (state.config?.profile || "alperen") === "zeynep";
    homeKcalBar.style.background = isZ ? "#10b981" : (pctK > 105 ? "#f43f5e" : "#3b82f6");
  }
  const homeBodyEl = document.getElementById("homeBodyText");
  if (homeBodyEl) {
    const bLogs = Array.isArray(state.spor?.bodyLogs) ? state.spor.bodyLogs : [];
    const lastB = bLogs.length ? bLogs[bLogs.length - 1] : null;
    if (lastB && lastB.kg) {
      const parts = [`${lastB.kg} kg`];
      if (lastB.fatPct != null) parts.push(`%${lastB.fatPct} yağ`);
      if (lastB.muscleKg != null) parts.push(`${lastB.muscleKg} kg kas`);
      homeBodyEl.textContent = `⚖️ Vücut (${lastB.date.slice(5)}): ${parts.join(" • ")}`;
    } else {
      const wLogs = Array.isArray(state.spor?.weights) ? state.spor.weights : [];
      const lastW = wLogs.length ? wLogs[wLogs.length - 1] : null;
      homeBodyEl.textContent = lastW ? `⚖️ Son Kilo (${lastW.date.slice(5)}): ${lastW.kg} kg` : "⚖️ Vücut: Henüz ölçüm yok (Mi Scale 2)";
    }
  }
  if (macroEl) {
    macroEl.textContent = `🥗 Bugün: ${totals.kcal}/${nt.kcal} kcal • ${totals.protein}/${nt.protein}g P • ${(totals.waterMl / 1000).toFixed(1)}L su`;
  }
  const hiddenSet = new Set(state.config.hiddenModules || []);
  const focusAllowed = FOCUS_MODE_MAP[homeFocusMode] || null;
  const ps5Ok = isPs5EnabledForProfile() && !hiddenSet.has("ps5") && (!focusAllowed || focusAllowed.includes("ps5"));
  ["jarvis", "akis", "spor", "beslenme", "vucut", "film", "mekan", "liste", "muzik", "seyahat", "akilliev", "ev", "etkinlik", "ikimiz", "kitap"].forEach(id => {
    const hide = hiddenSet.has(id) || (focusAllowed && !focusAllowed.includes(id));
    document.getElementById("hubTile-" + id)?.classList.toggle("hidden", hide);
  });
  const ps5Tile = document.getElementById("hubTilePs5");
  const havaTile = document.getElementById("hubTileHava");
  const havaOk = !hiddenSet.has("hava") && (!focusAllowed || focusAllowed.includes("hava"));
  ["all", "is", "spor", "haftasonu"].forEach(m => {
    document.getElementById("focusChip-" + m)?.classList.toggle("active", m === homeFocusMode);
  });
  if (ps5Tile) ps5Tile.classList.toggle("hidden", !ps5Ok);
  if (havaTile) {
    havaTile.classList.toggle("hidden", !havaOk);
    const spanFull = havaOk && !ps5Ok;
    havaTile.style.gridColumn = spanFull ? "span 2" : "";
    havaTile.style.flexDirection = spanFull ? "row" : "";
    havaTile.style.alignItems = spanFull ? "center" : "";
    havaTile.style.justifyContent = spanFull ? "flex-start" : "";
    havaTile.style.gap = spanFull ? "12px" : "";
  }
  renderHomeBriefing(ws, advice, totals);
  renderHomeWeatherStrip();
  renderHomeMatchStrip();
  renderHomePendingTasks();
  renderHomeAlerts();
  checkSundaySummaryBanner();
  renderBottomNav();
}

let homeFocusMode = "all"; // "all" | "is" | "spor" | "haftasonu"
const FOCUS_MODE_MAP = {
  all: null,
  is: ["jarvis", "liste", "akilliev", "ev", "hava", "muzik"],
  spor: ["jarvis", "spor", "beslenme", "vucut", "muzik", "hava", "liste"],
  haftasonu: ["jarvis", "ikimiz", "akis", "mekan", "film", "etkinlik", "ps5", "seyahat", "hava"]
};

function setHomeFocusMode(mode) {
  homeFocusMode = FOCUS_MODE_MAP[mode] !== undefined ? mode : "all";
  updateHome();
}

function renderHomeBriefing(ws, advice, totals) {
  const titleEl = document.getElementById("homeBriefingTitle");
  const lineEl = document.getElementById("homeBriefingLine");
  if (!titleEl || !lineEl) return;
  const hr = new Date().getHours();
  const greet = hr < 12 ? "Günaydın" : (hr < 18 ? "İyi günler" : "İyi akşamlar");
  const icon = hr < 12 ? "☀️" : (hr < 18 ? "🌤️" : "🌙");
  titleEl.textContent = `${greet} ${profileDisplayName()} ${icon}`;

  const parts = [];
  const streakInfo = getWeeklyStreak();
  const streakTag = streakInfo.streak > 0 ? ` (🔥 ${streakInfo.streak} Hf)` : "";
  parts.push(state.spor.activeSession ? `🏋️ Aktif antrenman var` : `🏋️ ${advice.rest ? "Bugün dinlen" : advice.title}${streakTag}`);
  const pendingShared = getPendingTasks().length;
  const pendingPersonal = (state.personalTasks || []).filter(t => !t.done).length;
  if (pendingShared || pendingPersonal) {
    const tParts = [];
    if (pendingShared) tParts.push(`${pendingShared} ortak`);
    if (pendingPersonal) tParts.push(`${pendingPersonal} kişisel`);
    parts.push(`✅ ${tParts.join(" + ")} görev`);
  }
  const urgentAlerts = [...getUpcomingEvAlerts(), ...getUpcomingEventAlerts()].filter(a => a.urgent);
  if (urgentAlerts.length) {
    parts.push(`🔔 ${urgentAlerts[0].title} (${urgentAlerts[0].badge})`);
  }
  if ((totals?.waterMl || 0) > 0) {
    parts.push(`💧 ${(totals.waterMl / 1000).toFixed(1)}L su`);
  }
  const slStats = getWeeklySleepStats();
  if (slStats.count && slStats.debtHours >= 2.5) {
    parts.push(`😴 -${slStats.debtHours}sa uyku borcu`);
  }
  lineEl.textContent = parts.join(" • ");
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
  if (currentView === "akis" && !openAkisDetail(id) && kez < 40) setTimeout(() => akisKartiAc(id, kez + 1), 250);
}
function handleShortcutDeepLink() {
  const params = new URLSearchParams(window.location.search);
  const clearUrl = () => {
    try { window.history.replaceState({}, document.title, window.location.pathname); } catch {}
  };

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
    const validViews = ["jarvis", "akis", "spor", "beslenme", "vucut", "film", "mekan", "liste", "muzik", "seyahat", "akilliev", "ev", "etkinlik", "ikimiz", "kitap", "hava", "ps5"];
    // Bildirimden gelen kart ve araç kapıları.
    if (openTarget === "panel" && ["gizem", "oyunlar", "yarimkare", "buzdolabi", "pazarlik", "miknatis", "tombala", "evposta"].includes(params.get("ad"))) { goHome(); kkPanel(params.get("ad")); return; }
    const kayit = params.get("kayit") || "";
    if (openTarget === "akis" && /^kart-[\w-]+$/.test(kayit)) { openApp("akis"); akisKartiAc(kayit.slice(5)); return; }
    if (UYARI_SEKME[openTarget] && openTarget !== "film" && (tab || kayit)) {
      aramadanGit([openTarget, tab, /^[a-z]+-[\w-]+$/.test(kayit) ? kayit : "", /^\d{4}-\d\d-\d\d$/.test(gun) ? { tarih: gun } : {}], 60);
      return;
    }
    if (openTarget === "araclar") { openToolsModal(tab || "bilgi"); return; }
    if (openTarget === "zaman") { openZamanCizgisi(); return; }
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
        if (mode === "tonight") {
          setFilmTab("oner");
          setTimeout(() => spinTonightWheel(), 200);
        } else if (["listem", "oner", "zevk"].includes(tab)) {
          setFilmTab(tab);
        }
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
    if (!state.shared.alisveris[today]) state.shared.alisveris[today] = [];
    state.shared.alisveris[today].push({ id: now, updatedAt: now, text, aisle: detectAisle(text), done: false });
    saveLocal();
    pushSharedToCloud(true);
    openApp("liste");
    setListMode("alisveris");
    showToast(`🛒 "${text}" alışveriş listesine eklendi!`, { type: "success", duration: 3800 });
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
  ["home", "jarvis", "spor", "beslenme", "vucut", "akis", "film", "mekan", "liste", "muzik", "seyahat", "akilliev", "ev", "etkinlik", "ikimiz", "hepsi", "kitap", "hava", "ps5"].forEach(v => {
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
  navHistory.push({ ad: currentView, y: window.scrollY });
  kutuKullan(name);
  showView(name);
  window.scrollTo({ top: 0, behavior: "instant" });
  if (name === "spor") setSporTab(state.spor.activeSession ? "aktif" : "ozet");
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
  if (name === "etkinlik") renderEtkinlik();
  if (name === "ikimiz") renderIkimiz();
  if (name === "hepsi") renderHepsi();
  if (name === "hava") refreshWeather(false);
  if (name === "kitap") { renderKitap(); refreshMissingBookCovers(false); }
  if (name === "ps5") { renderPs5(); loadPs5Deals(false); }
}

function openNutritionFromHome() {
  setNutritionDateToday();
  openApp("beslenme");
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


function quickAddWaterFromHome() {
  setNutritionDateToday();
  addWater(500);
  updateHome();
}

function openBodyFromHome() {
  openApp("vucut");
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
  if (ad === "etkinlik") renderEtkinlik();
  if (ad === "ikimiz") renderIkimiz();
  if (ad === "hepsi") renderHepsi();
  if (ad === "kitap") renderKitap();
  if (ad === "hava") renderHava();
}

function goBack() {
  if (jarvisPencereAcik()) { jarvisPencereKapat(); return; }
  const searchM = document.getElementById("searchModal");
  if (searchM && !searchM.classList.contains("hidden")) { closeGlobalSearch(); return; }
  const matchM = document.getElementById("matchModal");
  if (matchM && !matchM.classList.contains("hidden")) { closeMatchModal(); return; }
  const targetsM = document.getElementById("targetsModal");
  if (targetsM && !targetsM.classList.contains("hidden")) { closeTargetsModal(); return; }
  const kocM = document.getElementById("kocModal");
  if (kocM && !kocM.classList.contains("hidden")) { closeKoc(); return; }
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
const AYAR_ALAN = { cfgMusicGym: "appleMusicGym", cfgMusicVolley: "appleMusicVolleyball", cfgTmdb: "tmdbKey", cfgOmdb: "omdbKey", cfgTavily: "tavilyKey", cfgGemini: "geminiKey", cfgNtfyTopic: "ntfyTopic" };
function ayarKaydet(el) {
  const alan = AYAR_ALAN[el?.id];
  if (!alan) return;
  const deger = el.id === "cfgNtfyTopic" ? el.value.trim().replace(/^https?:\/\/ntfy\.sh\//i, "").replace(/^\/+/, "") : el.value.trim();
  if (deger === (state.config[alan] || "")) return;
  state.config[alan] = deger;
  saveLocal();
  pushPersonalToCloud(true);
  if (/Key$/.test(alan)) verifyApiKeys();
  if (alan === "tavilyKey" && deger) {
    aramaAnahtariDene(deger).then(() => showToast("Arama anahtarı çalışıyor.", { type: "success" }), () => showToast("Anahtar kaydedildi ama arama açılmadı. Eksik kopyalanmış olabilir.", { type: "error", duration: 5000 }));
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
  if (currentView === "etkinlik") renderEtkinlik();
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
  if (!confirm("Telefondaki kayıtlar, yedeği yüklemeden önceki hâline dönsün mü?")) return;
  yedekYukle(JSON.parse(localStorage.getItem("arslanlife_yedek_oncesi")));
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
      if (!confirm(`Bu yedekte:\n${icerik}${uyari}\n\nTelefondaki kayıtların yerine geçsin mi? Anahtarların ve kilidin değişmez, şimdiki hâlin bir kopyası telefonda saklanır.`)) return;
      yedekYukle(y);
      showToast("Yedek yüklendi, yenileniyor...", { type: "success" });
      setTimeout(() => location.reload(), 600);
    } catch { showToast("Bu dosya bir ArslanLife yedeği değil ya da yüklenemedi.", { type: "error" }); }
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
      await Promise.all(keys.map(k => caches.delete(k)));
    }
  } catch {}
  const cleanUrl = window.location.origin + window.location.pathname + "?v=" + Date.now();
  window.location.replace(cleanUrl);
}

// ================= IOS GESTURES =================
function isOverlayOpen() {
    return jarvisPencereAcik() || kkPanelAcik() || canliAcik() || sahneAcik() ||
      !document.getElementById("settingsModal").classList.contains("hidden") ||
      !document.getElementById("altModal").classList.contains("hidden") ||
      !document.getElementById("targetsModal").classList.contains("hidden") ||
      !document.getElementById("searchModal")?.classList.contains("hidden") ||
      !document.getElementById("matchModal")?.classList.contains("hidden") ||
      !document.getElementById("toolsModal")?.classList.contains("hidden") ||
      !document.getElementById("workoutSummaryModal")?.classList.contains("hidden") ||
      !document.getElementById("barcodeModal")?.classList.contains("hidden") ||
      !document.getElementById("bookDetailModal")?.classList.contains("hidden") ||
      !document.getElementById("filmDetayModal")?.classList.contains("hidden") ||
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
  const nav = document.getElementById("bottomNav"), v = window.visualViewport;
  if (!nav) return;
  if (innerWidth !== enEn) { enEn = innerWidth; enBoy = 0; }
  enBoy = Math.max(enBoy, innerHeight);
  nav.style.transform = "";
  if (document.body.classList.contains("kb-open") || isUserTyping() || (v && v.scale > 1.01) || innerWidth > innerHeight) return;
  const tamEkran = navigator.standalone === true && parseFloat(getComputedStyle(document.body).paddingTop) > 20;
  const fark = Math.round((tamEkran ? Math.max(enBoy, screen.height) : enBoy) - nav.getBoundingClientRect().bottom);
  if (fark > 8 && fark < 160) nav.style.transform = `translateY(${fark}px)`;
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
        window.scrollTo(window.scrollX, window.scrollY);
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
          if (currentView === "etkinlik") renderEtkinlik();
    if (currentView === "kitap") renderKitap();
          renderHomePendingTasks();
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
setTimeout(() => dizileriTazele().then(n => { if (n) renderHomeAlerts(); }).catch(() => {}), 15000);
fisiltiHook(() => { renderHomeAlerts(); if (currentView === "jarvis") renderJarvis(); });
maceraHook(() => { renderHomeAlerts(); if (currentView === "jarvis") renderJarvis(); });
setTimeout(() => loadAkisFeed(false).catch(() => {}), 50000);
setTimeout(() => maceraHazirla().catch(() => {}), 30000);
anlatanHook(() => { if (currentView === "home") renderHomeAlerts(); });
setTimeout(() => seyirHazirla().then(sayiHazirla).catch(() => {}), 45000);
yerHook((ekran, tur) => { openApp(ekran); if (tur === "market") setListMode("alisveris"); });
setInterval(() => { if (!document.hidden && currentView === "home" && !kkPanelAcik() && !canliAcik() && !document.activeElement?.matches("input,textarea")) updateHome(); }, 300000);
const evdeBekliyor = () => currentView === "home" && !kkPanelAcik() && !canliAcik() && !document.querySelector(".modal-backdrop:not(.hidden)") && !document.activeElement?.matches("input,textarea");
setTimeout(() => yerBak(evdeBekliyor), 2500);
document.addEventListener("visibilitychange", () => { if (!document.hidden) yerBak(evdeBekliyor); });
document.addEventListener("visibilitychange", () => { if (document.hidden) jarvisSirOrt(); });
setTimeout(() => sistemBak().then(renderHomeAlerts).catch(() => {}), 25000);
registerAkisHooks({
  goBack: () => goBack(),
  onAskJarvis: (card) => openJarvisWithCard(card),
  onTransfer: () => { if (currentView === "home") updateHome(); }
});
registerHavaHook(renderHomeWeatherStrip);
registerPs5Hook(renderHomeAlerts);
registerBitkiHooks({ onChange: () => { renderEv(); renderSmartHomeView(); } });
registerSmartHomeTaskProvider(() => getSmartHomeAlerts());
registerEvHooks({ onReceiptSynced: () => { renderSharedList(); updateHome(); }, onSmartHomeUpdate: () => { renderHomePendingTasks(); renderHomeAlerts(); if (currentView === "liste") renderSharedList(); if (currentView === "akilliev") renderSmartHomeView(); } });
ikimizKancasi(renderIkimiz);
gezinmeKur({
  git: (g) => aramadanGit(g), ekran: () => currentView, engel: () => isOverlayOpen() || isUserTyping() || Boolean(state.spor.activeSession && currentView === "spor"),
  // Kardeşe geçmek geçmişe eklenmez: Geri, gruba nereden girildiyse oraya döner.
  kardes: (ekran) => { openApp(ekran); if (currentView === ekran) navHistory.pop(); }
});
ayarlarKur(() => ({ bulut: ["online", "error"].find(x => document.getElementById("syncDot")?.classList.contains(x)) || "", ai: lastGeminiStatus.state }));
registerFirebaseCallbacks({
  onProfileReady: () => {
    try { ogunKutusuAl(); } catch (e) { console.warn("Öğün kutusu:", e); }
  },
  onSharedUpdate: () => {
    try { ogunKutusuAl(); } catch (e) { console.warn("Öğün kutusu:", e); }
    try { eslesmeIsle(); } catch (e) { console.warn("Eşleşme:", e); }
    ortakPanelCiz();
    if (shouldDeferUiSync()) { deferredSharedSync = true; return; }
    if (currentView === "mekan") renderPlaces();
    if (currentView === "liste") renderSharedList();
    if (currentView === "muzik") renderMuzik();
    if (currentView === "seyahat") renderSeyahat();
    if (currentView === "akilliev") renderSmartHomeView();
    if (currentView === "ev") renderEv();
    if (currentView === "etkinlik") renderEtkinlik();
    if (currentView === "ikimiz") renderIkimiz();
    if (currentView === "beslenme") renderBeslenme();
    renderHomePendingTasks();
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
    if (currentView === "film") renderFilm();
    if (currentView === "muzik") renderMuzik();
    if (currentView === "hava") renderHava();
    if (currentView === "ps5") {
      if (isPs5EnabledForProfile()) renderPs5();
      else showView("home");
    }
  },
  onPartnerUpdate: () => {
    renderHomeMatchStrip();
    if (currentView === "film") renderFilm();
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
    }
  }
});


Object.assign(window, {
  jarvisDugmesi, yedekGeriAl,
  yuMod, yuSabitle, yuKonus, yuBastan, yuCizYeniden, yuUyku,
  openZamanCizgisi, closeZamanCizgisi, setOlayFilter,
  goHome, goBack, openApp, openTasksFromHome, openNutritionFromHome, openBodyFromHome, quickAddWaterFromHome, nextZeynepLoveNote,
  // Akış
  akisKapakYap, akisMuhabirFoto, akisMuhabirYaz, akisMuhabirGonder, akisUydurma, akisZaman, akisUlke, akisKitapYazdir, akisKitapPaylas, akisIsYap, akisGit, akisDil, akisBirak, akisSure, akisPano, akisKonu, akisKonuEkle, akisKanal, akisKopyala, akisVideoDokun, akisYan, akisGecmis, akisSec, akisOku, akisTumu, akisSuz, akisDinleKart, akisTakip, akisIstek, akisSayiDinle, akisTahmin, akisTahminSonuc, akisDevam, akisDesteYeni, akisAt, akisSohbet, akisTavsan, akisIn, akisTavsanPaylas, akisDugum,
  setHomeFocusMode, toggleDynamicTheme,
  dunyamKim, dunyamUlke, dunyamSehir, dunyamSehirSil, dunyamIsaret, dunyamEkle, dunyamDoldur, dunyamAra, dunyamHazir, dunyamSehirAra, dunyamSec, dunyamListe, dunyamListeden, dunyamYakin, dunyamGittik, dunyamAc, dunyamRota, dunyamRotaAyar, dunyamRotaBul, dunyamOy, dunyamGeziyeCevir, geziTaslagi, kartCevir, kartGit, kartSev, kartYenile, kartBastan,
  hepsiGit, kardeseGit, ayarKapi, ayarKaydet, profilSec, bildirimAc,
  openSettings, closeSettings, saveSettings, selectProfile, runCloudDiagnostics,
  saveBottomTabsFromSettings, toggleHiddenModule, openGlobalSearch, closeGlobalSearch, runGlobalSearch, jumpFromSearch, openMatchModal, closeMatchModal, selectAppIcon, eslestirGoster, eslestirOkut, eslestirKopyala, eslestirYapistir, eslestirKapat, copyShortcutUrl,
  activateLockFromSettings, deactivateLockFromSettings, testLockNow,
  syncAllNow, exportBackup, importBackup, forceAppUpdate,
  triggerFaceIdUnlock, lockKeyPress, triggerToastUndo,
  // Spor & Beslenme
  setSporTab, startWorkoutSession, quickLogActivity, hafifKaydet, hafifBasla, hafifBitir, updateActiveSet,
  openKoc, closeKoc, kocHizli, kocSor, kocGit, kocPuan, kocKisalt, kocSureKapat, kocVakit, kocDegistir, kocSonraya, kocKucult, kocSes, kocDinlen,
  halSec, hareketSure, hareketOnay, hareketOynat, hareketGec, hareketGeri, hareketSes,
  odakYaz, odakAdim, odakBitti, odakDuzelt, odakSec, odakAdimAc, odakAdimSec, odakIsinma, odakListe, kocGitSonraki, setProgramSure, setGunHissi, hedefSec, hedefKaydet, hedefSil,
  toggleActiveSetDone, rateActiveSet, setSessionMinutes, toggleSessionPain, setAdaptCardOpen, startDeloadWeek, stopDeloadWeek, snoozeDeloadWeek, editReturnDate, addSetToExercise, removeSetFromExercise,
  openAltModal, closeAltModal, selectAltEncoded, applyCustomAlt,
  addExtraExercise, finishWorkoutSession, cancelWorkoutSession, closeWorkoutSummaryModal,
  deleteHistoryItem, startTimer, stopTimer, toggleTimerMute, addWeight,
  openAppleMusic, openTargetsModal, setTargetsModalTab, closeTargetsModal, saveTargetsModal, onTargetProfileFormChange, autoCalcTargetsFromProfile,
  setMealDraftText, addWater, quickAddProteinShake, handleMealPhotoSelect, clearMealPhoto,
  analyzeAndAddMeal, addManualMeal, adjustMealQty, editMeal, deleteMeal, saveMealAsFavorite,
  addFavoriteMeal, removeFavoriteMeal, changeNutritionDate, toggleManualMealBox,
  openBarcodeScanner, startBarcodeCamera, closeBarcodeScanner, lookupBarcode,
  setMikroGorunum, toggleMikroHepsi, secMikro,
  kcalAyarUygula,
  setBarcodeGramsPreset, updateBarcodeGrams, confirmBarcodeMeal, handleNutritionLabelPhoto, scanBarcodeFromPhoto, toggleBarcodeTorch, updateBarcodeName, estimateBarcodeProductWithAI, mutfakPanel, mutfakPlanAyar, mutfakYemekAc, mutfakListeAc, mutfakMalzemeSec, planOlustur, planDegistir, planCikar, tarifGetir, yemekYendi, planListeyeEkle, dolapEksikEkle, dolapFotoEkle, dolapTemizle, dolapOner, dolapPlanaKoy, menuFoto, menuYendi, gunTurDegistir, gunAyarAc, setCesitAcik, togglePaylas, eseGonder, ogunKutusuAl, saveMealEdit, recalcMeal, copyYesterdayMeals, refreshNutritionCoach, askDytMia, askDytMiaQuick, clearDytMiaChat, adjustMealQty, adjustSleepForDate, setSleepCardOpen, vucutHepsiAc, vucutUyku, vucutOlcum, renderAkis, loadAkisFeed, generateMoreAkisCards, setAkisFilter, toggleAkisSavedView, toggleAkisSaveCard, openAkisDetail, closeAkisDetail, shareAkisCard, dislikeAkisCard, scrollAkisNext, resetAkisTasteProfile, repairAkisCardImage, toggleAkisTopicBar, requestAkisTopic, clearAkisTopic, handleAkisCardTap, toggleAkisLikeCard, getAkisPanelOpacity, setAkisPanelOpacity, setAkisTopicTab, toggleAkisPinTopic, convertLinkOrTextToAkisCard, setAkisMode, toggleAkisLast6h, selectPinnedAkisTopic, dismissSharedAkisCard, openAkisShareSheet, closeAkisShareSheet, sendAkisCardToPartner, openAkisTransferSheet, closeAkisTransferSheet, transferAkisCardTo, askJarvisAboutAkisCard, openAkisGlossary, closeAkisGlossary, toggleAkisNightMode, addAkisMutedWord, removeAkisMutedWord, openJarvisWithCard, selectBobProject, createBobProject, deleteBobProject, toggleBobMemoryPanel, setBobDraftText, clearBobPhoto, handleBobPhotoSelect, toggleBobVoiceInput, speakBobMessage, addBobMaterialsToShopping, askBobQuick, sendBobMessage,
  addMeasurement, deleteMeasurement, selectAnalyticsExercise, applyOverloadWeight,
  triggerBodySyncShortcut, copyBackgroundScaleUrl, setBodyChartMetric, setBodyChartOverlay, setBodyChartRange, toggleBodyRollingAvg, toggleBodyMorningOnly, setBodyDayAggMode, generateBodyCoachBriefing, toggleBodyManualForm, setBodyMacroGoal, saveManualBodyLog, deleteBodyLog, handleZeppScreenshot, applyBodyMacrosToNutrition, setVucutDetay, sendSporCoachMessage, askSporCoachQuick, clearSporCoachChat,
  // Film
  setFilmTab, setFilmRecMode, setFilmRecMood, setFilmRecMaxMin, setFilmRecPlatform,
  toggleFilmHiddenGem, toggleFilmFilters, toggleFilmBlindMode, revealFilmBlindCard,
  setFilmListFilter, setFilmPlatformFilter, setFilmListQuery, setFilmListSort,
  filmBaska, filmBasla, filmBitti, filmDaha, filmAraAc, filmSuzAc, filmDetay, filmDetayKapat,
  toggleOwnedPlatform, openFilmTrailer, refreshAllMissingFilmMeta, clearFilmSearch,
  searchTMDB, searchTMDBPerson, addFilmManualEncoded, saveFilm, updateFilmRate,
  toggleFilmFavorite, setFilmStatus, toggleFilmStatus, removeFilm, sendFilmToPartner,
  respondFilmShare, runFilmQuickScenario, findSimilarFilms, getRecommendations,
  replaceFilmRec, loadTrending, spinTonightWheel,
  startTonightDuel, pickDuelWinner, resetTonightPicker, refreshFilmMeta, stepTvProgress,
  setTasteMode, setTasteFilter, dismissCoupleMatchBanner, rateTasteCard, wantTasteCard,
  skipTasteCard, undoTasteCard, resetTasteSkipped,
  // Mekan
  setMekanTab, haritaTekrar, setPlaceStatusFilter, setPlaceFilterEncoded, fillPlaceFormWithGPS, fillPlaceFromMapLink,
  mekanForm, mekanAc, mekanPuan, simdiNereye, nereyeKapat, etkinlikForm, etkinlikAc,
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
  kayitIste, kayitYapistir, unutulanAc, kanalGonder, konserEkle,
  tadimAc, tadimDevam, tadimKapat, tadimCal, tadimKarar, tadimGeri, tadimSevilenCal, ozDuzeltAc, ozDuzelt,
  ruhPanel, ruhAnla, ruhOzelKaydet, ruhOzelDuzelt, ruhOzelSil, gecisAc, gecisAyarla, yolAc, yolCiz, yolKal, yolDur, yolCal, yolListe, yolRuhYap,
  hazirBaslat, hazirKur, hazirDegistir, ruhSec, ruhCevap, yenilikDegistir, havuzDoldur, djSoyle, djKuralSil, haftalikAc,
  secMuzik, muzikSarkiMenu, muzikListeMenu, sanatciOnerme, antrenmanMuzigi, sanatciAc, muzikEkranOku, muzikEkranSec, muzikEkranKapat, muzikEkranKaydet, eslesmeBaslat, eslesmeOy, setMusicNote, setManualSearchQuery, generateMusicRecommendations, extendMusicPlaylist, generateCoupleBlend, generateSimilarPlaylist, replaceMusicTrack, dislikeMusicTrack, restoreDislikedTrack, loadHistoryPlaylist, deleteHistoryPlaylist, saveCurrentPlaylist, saveHistoryPlaylist, loadSavedPlaylist, renameSavedPlaylist, deleteSavedPlaylist, exportSavedPlaylistToAppleMusic, toggleFavoriteTrack, toggleCoupleTrack, saveShareToFavorites, addShareToCouple, sendTrackToPartner, dismissMusicShare, searchManualTrack, clearManualSearch, addManualSearchResult, exportToAppleMusicShortcut, playTrackPreview, togglePlaylistPreview, stepPlaylistPreview, stopPlaylistPreview,
  // Seyahat
  setSeyahatTab, selectTrip, toggleNewTripForm, createTrip, deleteTrip,
  addTripBooking, deleteTripBooking, addItineraryItem, toggleItineraryItem, deleteItineraryItem,
  setPackingOwner, addPackingItem, applyPackingTemplate, generateSmartPackingList, applySmartPackingSuggestions, clearSmartPackingSuggestions, togglePackingItem, deletePackingItem,
  fetchLiveRates, updateFxAmountLive, updateFxCalc, swapFxCurrencies, sharePackingWhatsApp,
  // Ev & Araç
  setEvTab, setExpenseMonth, editCategoryBudget, handleBankCsvImport, handleBankScreenshotImport, handleReceiptPhotoImport, deleteExpenseItem, shareExpenseSummaryWhatsApp, addBill, toggleBillPaid, editBill, deleteBill, addVehicleItem, deleteVehicleItem,
  radarLinkYaz, radarYapistir, loadPriceWatchData, searchProductCandidates, clearRadarCandidates, toggleManualRadarForm, selectProductCandidate, addManualPriceWatch, editPriceWatchTarget, deletePriceWatch, loadSmartHomeData, resetDeviceCare, editDeviceCareCycle, triggerLiveSmartHomeFetch, sendSmartHomeCommand, saveSmartHomePat, clearSmartHomePat, renderSmartHomeView, openSmartHomeConfirmModal, closeSmartHomeConfirmModal, confirmSmartHomeAction, completeSmartHomeTask, selectPetZeroPortion, setSmartHomeTrendMetric, evSahneAc, evSahneAdim, evSahneCalistir, evOdaSec, evOdaAdi, evOdaSupur, testNtfyNotification, openErrorLogModal, closeErrorLogModal, setErrorLogFilter, toggleNtfyErrorsSetting, triggerTestErrorLog, clearSharedErrorLogs, copyErrorLogReport,
  // Etkinlik & Vizyon
  setEtkinlikTab, setEventFilter, addEvent, editEvent, deleteEvent, exportEventToICS,
  loadNowPlayingTR, setVizyonSearch, planCinemaFromMovie, saveVizyonToFilmList, transferCinemaEventToFilm, transferRestaurantEventToPlace, dismissEventTransfer, shareEventWhatsApp,
  addSpecialDay, editSpecialDay, handleEventPhoto, editSpecialDayGift, deleteSpecialDay, addTimeCapsule, openTimeCapsule, deleteTimeCapsule,
  // Hava Durumu
  refreshWeather, useMyLocationWeather, searchWeatherCity,
  addWeatherLocationFromSearch, selectWeatherLocation, removeWeatherLocation,
  // v6.0 Yeni Özellikler (İlaç, Bitki, e-Nabız, Merak, Turnuva, Fiş/Hesap, Nabız, Hazine, Ankara, Menü, Alıntı)
  setAnalitikSubTab, setVucutSubTab, setMenuTransCurrency, handleMenuTranslatorPhoto,
  setSmartHomeSubTab, setSmartHomeTrendMetric, evSahneAc, evSahneAdim, evSahneCalistir, evOdaSec, evOdaAdi, evOdaSupur, sendCatSummaryNtfy,
  setIkimizSubTab, setPulseScoreDraft, submitCouplePulse, toggleHuntCreateForm, createTreasureHunt, submitHuntStageAnswer, deleteTreasureHunt,
  loadAnkaraRadarData, addAnkaraRadarKeyword, removeAnkaraRadarKeyword, addAnkaraEventToAgenda,
  setCarkSubTab, startCoupleBracket, pickBracketChoice, resetCoupleBracket,
  updateBillSplitField, shareBillSplitWhatsApp,
  handleBookQuotePhoto, addBookQuoteManual, deleteBookQuote,
  setMedSymptomFilter, setMedSearchQuery, toggleMedAddForm, addMedicineManual, handleMedPhotoScan, editMedicineExpiry, deleteMedicine, toggleMedDose, saveMedDose, stopMedDose,
  togglePlantAddForm, addPlantManual, handleIdentifyPlantPhoto, handleLeafDoctorPhoto, logPlantAction, deletePlant,
  selectLabMarker, toggleLabManualForm, toggleLabTextImport, addLabTestManual, saveLabDraft, cancelLabDraft, dropLabRow, handleLabPhotoImport, handleLabTextImport, deleteLabTest,
  // Kitaplık
  setKitapTab, setKitapFilter, setKitapSearch, toggleBookAddPanel, searchBooksOnline,
  addBookFromSearch, addBookManual, handleShelfPhotoSelect, toggleShelfCandidate, confirmShelfBooks,
  startBookIsbnCamera, stopBookIsbnCamera, lookupBookIsbn, openBookDetail, closeBookDetail,
  toggleBookOwned, setBookStatus, setBookYear, updateBookPage, rateBook, editBookLentTo, sendBookToPriceRadar,
  deleteBook, setBookAiTarget, setBookAiMode, generateBookRecommendations, addRecBookToWishlist,
  addRecBookToRadar, editBookGoal, refreshMissingBookCovers, editBookCoverUrl,
  // PS5 Radar
  loadPs5Deals, setPs5Tab, setPs5DealFilter, ps5Daha, setPs5DealSearch, togglePs5HideAddOns,
  togglePs5IgnoredBox, togglePs5OwnedBox, markPs5DealOwned, ignorePs5Deal, unignorePs5Deal,
  bulkAddPs5Owned, setPs5RecGenre, setPs5RecPace,
  addPs5Game, addPs5GameFromDeal, editPs5Game, togglePs5Owned, deletePs5Game,
  addPs5Release, deletePs5Release, findPs5ReleaseDate, generatePs5Recommendations,
  // Hızlı Araçlar, AI Koç & Aylık Karne
  openToolsModal, closeToolsModal, setToolsTab, addQuickCard, editQuickCard, copyQuickCard, deleteQuickCard,
  saveParkingPinGPS, clearParkingPin,   // JARVIS AI
  renderJarvis, askJarvisQuick, setJarvisDraft, toggleJarvisAutoSpeak, clearJarvisChat, handleJarvisPhotoSelect, clearJarvisPhoto, confirmJarvisSmartHomeCmd,
  // AI Komuta & Haftalık Özet
  dunyaDegis, dunyaYedik, dunyaEkle, dunyaSil, dunyaTarif, dunyaListe, dunyaBuyut, dunyaSec,
  oyunTelepati, oyunEmoji, oyunHarf, oyunHizBasla, oyunHizDokun, oyunHizYeter, oyunCizSec, oyunKalem, oyunCizGeri, oyunCizGonder, oyunCizTahmin, oyunYuru, oyunHarita, gizemSec, gizemEle, gizemJoker, gizemGordum, kilikBirak, kilikGor, evYaz, evGrubuKarti,
  mutfakEller, mutfakAdim, mutfakSayac, mutfakSayacSil, mutfakBitir, mutfakYarim, kocCanli, canliDevam, canliKucult,
  pcHohla, pansiyonGec, pansiyonSehir, pansiyonKart, tmDiz, tmTikla, tmOdulYaz, tmOdulSec, tmOdulDegis, tmOdulKoy, tmOnay, teraziAc, tabakOner, mkTopla, mkBirak, uyariyaGit, gunDurumuYaz, calintiYap, evPostaCevap, lazerAc, lazerKapat, lazerTekrar, nobetSec, nobetBasla, nobetUyut, nobetBitir, ziyaretci, bodrumDokun, bodrumKol, bodrumDisko, bodrumListeye, filmAc, filmOynat, sayiAc, romanCevir, romanSonSec, romanPaylas, romanGonder, yarimYaz, evSula, evNotYaz, evMiknatis, cerceveBak, cerceveSil, cerceveEkle, jarvisYaptir, jarvisGonder, jarvisDinle, jarvisGeriAl, jarvisTekrar, jarvisPanel, jarvisNotEkle, jarvisNotDuzelt, jarvisNotSil, jarvisBrifingAyar, jarvisEvKapat, jarvisPencereAc, jarvisPencereKapat, jarvisUzmanAc, jarvisOnayla, jarvisVazgec, jarvisHedefSil, jarvisYetki, jarvisTakvimAl, jarvisTakvimSil, jarvisTakvimAd, jarvisSistemBak, jarvisKisiSil, jarvisAliskanlik, jarvisIstekKopyala, jarvisIstekSil, jarvisRandevuKaydet, jarvisRandevuSil, jarvisGunDegis, jarvisGunAc, jarvisDuzen, jarvisHuy, jarvisSurprizAdim, jarvisSurprizSil, klasikDegistir, kkCiz, sahneIste, sahneListe, sahneTakvim, sahneMuzik, sahneSil, sahneBaslat, sahneKapat, pazarlikIstek, pazarlikBaslat, pazarlikTakvim, birlesimYap, gozAc, gozYaz, gozUstlen, kkEseYaz, kalpGonder, kkPanel, kkPanelKapat, kkTam, kkIsBitir, kkBugune, kkAc, kkKime, kkIsEkle, kkUrunEkle, kkAlindi, kkFatura, kkYedim, kkSu, kkSpor, kkCal, canliAc, canliKapat, canliSessiz, canliKisik, canliYaz, canliKamera, canliUnut,
  jarvisMaceraAc, jarvisFisiltiAc, fisiltiAl, fisiltiBitir, jarvisYerEkle, jarvisGelecek, jarvisKarar, maceraBitti, maceraDegistir, maceraIste, yerAc, yerSil: (id) => { yerSil(id); renderJarvis(); }, jarvisPanodan, aksamAc, aksamKapat, aksamYeni, aksamOy, aksamPlanla, tarifListeye, tarifSil, postaCevapla, postaGoruldu, jarvisUyariAyar, jarvisHatirlatmaSil, jarvisRutinKaydet, jarvisRutinDuzelt, jarvisRutinSil,
  haftaKonus, aramadanSor, setLockDelay, renderSecurityStatusInSettings,
  aracSec, aracIsSec, aracKaydi, aracDuzenle, aracRenk, aracKaydet, aracEkle, aracSil, aracHatirlat, kararMod, kararIs, kararDuzen, kararYenile, kararEkle, kararCikar, kararFikir, kararCevir, kararTamam, parkAc, parkSec, parkFotoSec,
  okuBasla, okuBitir, okuSayfaAc, okuVazgec, okuKaydet, okuSec, kitapEkleAc, kitapKapakAc,
  ucIs, ucSec, bugunGorunumDegistir, bdDevret, bdBitir, bdGun, bdGunEkle, bdNot, bdPanelBitir, bdTasi,
  hediyeEkle, hediyeDurum, hediyeSil, hediyeDefteriAc, dogumGunuEkle, dogumGunuGec,
  ps5Oyna, ps5OynaNot, ps5OynaBitir, olayaGit, olayKalp, setOlayGun,
  bobAdim, bobAlet, bobOnceSonra,
  copGeri, copDaha, kkOzelBitir,
  ozelAc, kilitVazgec, kilitAlani, sesBasla, sesBitir, sesVazgec, sesGonder, sesCal,
  taraFoto, taraSayfaSil, taraBaslat, taraIlan, taraAc, taraKopyala, taraGonder, taraSil, uykuAdresKopyala,
  sessizYaz, haberTurYaz, bildirimPush, eyZaman, eySes, eySesSil, eyBirak, eyVazgec,
  toggleTripEdit, saveTripEdit, handleBookingPhoto, ikHal, ikSoz, planOlur, planBaska, sehirSec, tatHazirla, tatIsaretle, tatEkle, sozOku, geziPuan, geziAni, setPlantWatered, waterAllPlants, editVehicleItem, saveVehicleKm, vehicleDone, vehicleTypeChanged,
  addQuickExpense, toggleExpenseCategory, setExpenseCategory, handleBillPhoto, billKindChanged
});

initGestures();
initKeyboardGuard();
initSecurityListeners();
sesKur({ gorev: sesliGorevEkle, not: eseSesGeldi }, () => { if (currentView === "liste") renderSharedList(); else if (kkPanelAcik()) kkCiz(); else if (currentView === "jarvis") renderJarvis(); });
applyAppIcon();
applyDynamicDayTheme();
setInterval(() => {
  applyDynamicDayTheme();
  if (document.visibilityState === "visible") { initHomeWeatherSilent(); loadPriceWatchData(); }
}, 15 * 60 * 1000);
trackPassiveSleepActivity();
setTimeout(loadPriceWatchData, 8000); // bulut bağlantısı kurulduktan sonra
loadSmartHomeData(false);
window.__arslanBootOk = true;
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
if (typeof window.__flushBootQueue === "function") window.__flushBootQueue();
initFirebase().then(() => { loadSmartHomeData(false); return flushOlaylar(); }).catch(() => {});
verifyApiKeys();
loadPs5Deals(false);
handleShortcutDeepLink();
if ("serviceWorker" in navigator) {
  // Modüller sayfa yüklendikten sonra çalışabilir: load olayı geçmişse beklemeden kaydedilir.
  const swKaydet = () => navigator.serviceWorker.register("./sw.js").catch(() => {});
  if (document.readyState === "complete") swKaydet(); else window.addEventListener("load", swKaydet);
}
