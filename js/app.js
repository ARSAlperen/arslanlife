import { openZamanCizgisi, closeZamanCizgisi, setOlayFilter, flushOlaylar } from "./olaylar.js?v=8.45.0";
import {
  NAV_MODULES, state, replaceState, saveLocal, profileDisplayName, todayISO, escapeHtml
} from "./state.js?v=8.45.0";
import {
  showToast, triggerToastUndo
} from "./ui.js?v=8.45.0";
import {
  testNtfyNotification, notifyDailyUrgentOnce
} from "./notify.js?v=8.45.0";
import {
  syncLocalErrorsToShared, updateSettingsErrorBadge, openErrorLogModal, closeErrorLogModal, setErrorLogFilter, toggleNtfyErrorsSetting, triggerTestErrorLog, clearSharedErrorLogs, copyErrorLogReport, renderErrorLogModal
} from "./diagnostics.js?v=8.45.0";
import {
  testGeminiKey, testTmdbKey
} from "./gemini.js?v=8.45.0";
import {
  registerFirebaseCallbacks, initFirebase, pushSharedToCloud, pushPersonalToCloud, diagnoseCloudConnection
} from "./firebase.js?v=8.45.0";
import {
  isWebAuthnSupported, setupSecurityLock, disableSecurityLock, showLockScreen, triggerFaceIdUnlock, lockKeyPress, initSecurityListeners
} from "./security.js?v=8.45.0";
import {
  openKoc, closeKoc, kocHizli, kocSor, kocGit, kocPuan, kocKisalt, kocSureKapat, kocVakit, kocDegistir, kocSonraya, kocKucult, kocSes
} from "./koc.js?v=8.45.0";
import { halSec, halAlarm, hareketSure, hareketOnay, hareketOynat, hareketGec, hareketGeri, hareketSes } from "./hareket.js?v=8.45.0";
import { getGunProgrami } from "./program.js?v=8.45.0";
import {
  odakYaz, odakAdim, odakBitti, odakDuzelt, odakSec, odakAdimAc, odakAdimSec, odakIsinma, odakListe, kocGitSonraki
} from "./odak.js?v=8.45.0";
import {
  registerSporHooks, getWeeklyStats, getWeeklyStreak, trackPassiveSleepActivity, getWeeklySleepStats, recordSleepFromShortcut, adjustSleepForDate, setSleepCardOpen, setProgramSure, setGunHissi, hedefSec, hedefKaydet, hedefSil, renderSpor, renderVucut, setSporTab, startWorkoutSession, quickLogActivity, quickLogPregnancyActivity, startPregnancyRoutine, finishPregnancyRoutine, updateActiveSet, toggleActiveSetDone, rateActiveSet, setSessionMinutes, toggleSessionPain, setAdaptCardOpen, startDeloadWeek, stopDeloadWeek, snoozeDeloadWeek, editReturnDate, addSetToExercise, removeSetFromExercise, openAltModal, closeAltModal, selectAltEncoded, applyCustomAlt, addExtraExercise, finishWorkoutSession, cancelWorkoutSession, closeWorkoutSummaryModal, deleteHistoryItem, startTimer, stopTimer, kocDinlen, toggleTimerMute, addWeight, openAppleMusic, openTargetsModal, setTargetsModalTab, closeTargetsModal, saveTargetsModal, onTargetProfileFormChange, autoCalcTargetsFromProfile, addMeasurement, deleteMeasurement, selectAnalyticsExercise, applyOverloadWeight, setAnalitikSubTab, setVucutSubTab, recordWeightFromShortcut, recordBodyComposition, recordBodyCompositionBatch, triggerBodySyncShortcut, copyBackgroundScaleUrl, setBodyChartMetric, setBodyChartOverlay, setBodyChartRange, toggleBodyRollingAvg, toggleBodyMorningOnly, setBodyDayAggMode, generateBodyCoachBriefing, toggleBodyManualForm, setBodyMacroGoal, saveManualBodyLog, deleteBodyLog, handleZeppScreenshot, applyBodyMacrosToNutrition, setVucutDetay, sendSporCoachMessage, askSporCoachQuick, clearSporCoachChat
} from "./spor.js?v=8.45.0";
import {
  registerBeslenmeHook, gunHedefi, gunTurDegistir, gunAyarAc, renderBeslenme, syncNutritionTargetsFromBodyIfAuto, isBeslenmeAiBusy, setMealDraftText, getDayNutrition, setNutritionDateToday, addWater, quickAddProteinShake, handleMealPhotoSelect, clearMealPhoto, analyzeAndAddMeal, addManualMeal, adjustMealQty, editMeal, deleteMeal, saveMealAsFavorite, addFavoriteMeal, removeFavoriteMeal, changeNutritionDate, toggleManualMealBox, openBarcodeScanner, startBarcodeCamera, closeBarcodeScanner, lookupBarcode, setBarcodeGramsPreset, updateBarcodeGrams, confirmBarcodeMeal, handleNutritionLabelPhoto, scanBarcodeFromPhoto, toggleBarcodeTorch, updateBarcodeName, estimateBarcodeProductWithAI, setCesitAcik, togglePaylas, eseGonder, ogunKutusuAl, saveMealEdit, recalcMeal, copyYesterdayMeals, refreshNutritionCoach, askDytMia, askDytMiaQuick, clearDytMiaChat
} from "./beslenme.js?v=8.45.0";
import { setMikroGorunum, toggleMikroHepsi, secMikro, toggleTakviyeForm, mikroTakviyeAl, takviyeKaydet, takviyeEtiketOku } from "./mikro.js?v=8.45.0";
import { sanatciAc, muzikEkranOku, muzikEkranSec, muzikEkranKapat, muzikEkranKaydet, eslesmeBaslat, eslesmeOy, eslesmeIsle, yeniCikanTazele, kapakTamamla } from "./dj.js?v=8.45.0";
import { favoriTani, hazirBaslat, hazirKur, hazirDegistir, ruhSec, ruhCevap, yenilikDegistir, havuzDoldur, havuzHazirla, havuzEk, djSoyle, djKuralSil, haftalikKur, haftalikAc, ninniOner, ninniOneriEkle, ninniSil, ninniAktar } from "./dinle.js?v=8.45.0";
import { tadimAc, tadimDevam, tadimKapat, tadimCal, tadimKarar, tadimGeri, tadimSevilenCal, ozDuzeltAc, ozDuzelt } from "./tanima.js?v=8.45.0";
import { ruhPanel, ruhAnla, ruhOzelKaydet, ruhOzelDuzelt, ruhOzelSil, gecisAc, gecisAyarla, yolAc, yolCiz, yolKal, yolDur, yolCal, yolListe, yolRuhYap } from "./yolculuk.js?v=8.45.0";
import { kayitIste, kayitYapistir, unutulanAc, kanalGonder, konserTazele, konserEkle } from "./kayit.js?v=8.45.0";
import { registerMutfakHook, mutfakPanel, mutfakPlanAyar, mutfakYemekAc, mutfakListeAc, mutfakMalzemeSec, planOlustur, planDegistir, planCikar, tarifGetir, yemekYendi, planListeyeEkle, dolapEksikEkle, dolapFotoEkle, dolapTemizle, dolapOner, dolapPlanaKoy, menuFoto, menuYendi } from "./mutfak.js?v=8.45.0";
import { registerKiloHook, kcalAyarUygula, gebelikOncesiKaydet } from "./kilo.js?v=8.45.0";
import {
  registerJarvisHooks, renderJarvis, askJarvisQuick, setJarvisDraft, toggleJarvisAutoSpeak, clearJarvisChat, handleJarvisPhotoSelect, clearJarvisPhoto, confirmJarvisSmartHomeCmd, openJarvisWithCard,
  jarvisYaptir, jarvisGonder, jarvisDinle, jarvisGeriAl, jarvisTekrar, jarvisPanodan, jarvisPaylas, jarvisSirOrt, jarvisKarar, jarvisOnayla, jarvisVazgec, jarvisEvKapat, jarvisPencereAc, jarvisPencereKapat, jarvisPencereAcik,
  jarvisUzmanAc
} from "./jarvis.js?v=8.45.0";
import { jarvisPanel, jarvisNotEkle, jarvisNotDuzelt, jarvisNotSil, jarvisBrifingAyar, jarvisUyariAyar, jarvisHatirlatmaSil, jarvisRutinKaydet, jarvisRutinDuzelt, jarvisRutinSil, jarvisHedefSil, jarvisYetki, jarvisTakvimAl, jarvisTakvimSil, jarvisTakvimAd, jarvisSistemBak, jarvisKisiSil, jarvisAliskanlik, jarvisIstekKopyala, jarvisIstekSil, jarvisRandevuKaydet, jarvisRandevuSil, jarvisGunDegis, jarvisGunAc, jarvisDuzen, jarvisHuy, jarvisSurprizAdim, jarvisSurprizSil, jarvisMaceraAc, jarvisFisiltiAc, jarvisYerEkle, jarvisGelecek } from "./jarvis-panel.js?v=8.45.0";
import { postaCiz, postaCevapla, postaGoruldu, sistemBak, sistemUyarilari } from "./jarvis-beyin.js?v=8.45.0";
import { randevuUyarilari } from "./randevu.js?v=8.45.0";
import { aksamAc, aksamKapat, aksamYeni, aksamOy, aksamPlanla, aksamCiz } from "./aksam.js?v=8.45.0";
import { gunSatiri } from "./gun-akisi.js?v=8.45.0";
import { tarifListeye, tarifSil } from "./mutfak.js?v=8.45.0";
import { kokpitCiz, klasikDegistir, klasikMi, kutuKullan, jarvisHali, kkEseYaz, kalpGonder, kkCiz, ortakPanelCiz, kkPanel, kkPanelKapat, kkPanelAcik, kkTam, kkIsBitir, kkBugune, kkAc, kkKime, kkIsEkle, kkUrunEkle, kkAlindi, kkTakviye, kkFatura, kkYedim, kkSu, kkSpor, kkCal } from "./anaekran.js?v=8.45.0";
import { yuMod, yuSabitle, yuKonus, yuBastan, yuCizYeniden, yuUyku } from "./yasayan-ev.js?v=8.45.0";
import { sehirYaz } from "./sehir.js?v=8.45.0";
import { anlatanHook, anlatanSatirlari, seyirHazirla, bebekHazirla, bebekKapat } from "./anlatan.js?v=8.45.0";
import { sahneIste, sahneListe, sahneTakvim, sahneMuzik, sahneSil, sahneBaslat, sahneKapat, sahneAcik, pazarlikIstek, pazarlikBaslat, pazarlikTakvim } from "./sahne.js?v=8.45.0";
import { lazerAc, lazerKapat, lazerTekrar, nobetSec, nobetBasla, nobetUyut, nobetBitir } from "./ev-oyun.js?v=8.45.0";
import { ziyaretci, bodrumDokun, bodrumKol, bodrumDisko, bodrumListeye, filmAc, filmOynat } from "./ev-sir.js?v=8.45.0";
import { sayiHazirla, sayiAc, kitapAc, kitapNotYaz, romanCevir, romanSonSec, romanPaylas, romanGonder, yarimYaz } from "./roman.js?v=8.45.0";
import { evSula, evNotYaz, evMiknatis, cerceveBak, cerceveSil, cerceveEkle } from "./ev-esya.js?v=8.45.0";
import { kutlamaBak, calintiYap, evPostaCevap } from "./ev-hayat.js?v=8.45.0";
import { suruklemeKur, gunDurumuYaz, birlesimYap, gozAc, gozYaz, gozUstlen } from "./birlestir.js?v=8.45.0";
import { mutfakEller, mutfakAdim, mutfakSayac, mutfakSayacSil, mutfakBitir, mutfakYarim, kocCanli } from "./eller.js?v=8.45.0";
import { dunyaDegis, dunyaYedik, dunyaEkle, dunyaSil, dunyaTarif, dunyaListe, dunyaBuyut, dunyaSec } from "./dunya.js?v=8.45.0";
import { isimYeni, isimAc, isimBicem, isimSec, isimGeri, isimKarar, isimBilgi } from "./isim.js?v=8.45.0";
import { oyunSatiri, oyunTelepati, oyunEmoji, oyunHarf, oyunHizBasla, oyunHizDokun, oyunHizYeter, oyunCizSec, oyunKalem, oyunCizGeri, oyunCizGonder, oyunCizTahmin, oyunYuru, oyunHarita } from "./oyunlar.js?v=8.45.0";
import { gizemHazirla, gizemSec, gizemEle, gizemJoker, gizemSatiri, gizemGordum } from "./gizem.js?v=8.45.0";
import { kilik, kilikHook, kilikYokla, kilikBirak, kilikGor } from "./kostum.js?v=8.45.0";
import { evYaz, evDedikodu, evGrubuKarti } from "./konusan-ev.js?v=8.45.0";
import { canliAc, canliKapat, canliAcik, canliSessiz, canliKisik, canliYaz, canliKamera, canliUnut, canliDevam, canliKucult, canliHook } from "./canli.js?v=8.45.0";
import { deneyUyarisi } from "./dedektif.js?v=8.45.0";
import { maceraHook, maceraHazirla, maceraBitti, maceraDegistir, maceraIste, maceraSatiri } from "./macera.js?v=8.45.0";
import { fisiltiHook, fisiltiAl, fisiltiBitir, fisiltiSatiri } from "./fisilti.js?v=8.45.0";
import { yerHook, yerBak, yerAc, yerSil, yerCiz } from "./yer.js?v=8.45.0";
import { brifingBasla } from "./brifing-kur.js?v=8.45.0";
import {
  renderAkis, loadAkisFeed, generateMoreAkisCards, setAkisFilter, toggleAkisSavedView, toggleAkisSaveCard, openAkisDetail, closeAkisDetail, shareAkisCard, dislikeAkisCard, scrollAkisNext, resetAkisTasteProfile, repairAkisCardImage, toggleAkisTopicBar, requestAkisTopic, clearAkisTopic, handleAkisCardTap, toggleAkisLikeCard, getAkisPanelOpacity, setAkisPanelOpacity, registerAkisHooks, setAkisTopicTab, toggleAkisPinTopic, convertLinkOrTextToAkisCard, setAkisMode, toggleAkisLast6h, selectPinnedAkisTopic, dismissSharedAkisCard, openAkisShareSheet, closeAkisShareSheet, sendAkisCardToPartner, openAkisTransferSheet, closeAkisTransferSheet, transferAkisCardTo, askJarvisAboutAkisCard, openAkisGlossary, closeAkisGlossary, toggleAkisNightMode, addAkisMutedWord, removeAkisMutedWord, renderAkisMuteListInSettings, handleAkisBack, akisGit, akisDil, akisBirak, akisSure, akisPano, akisKonu, akisKonuEkle, akisKanal, akisKopyala, akisVideoDokun, akisYan, akisGecmis, akisSec, akisOku, akisTumu, akisSuz, akisDinleKart, akisTakip, akisIstek
} from "./akis.js?v=8.45.0";
import { akisSayiDinle, akisTahmin, akisTahminSonuc, akisDevam, akisDesteYeni, akisAt, akisSohbet, akisTavsan, akisIn, akisTavsanPaylas, akisDugum, akisGazete, akisGazeteNot } from "./akis-dergi.js?v=8.45.0";
import { akisKapakYap, akisMuhabirFoto, akisMuhabirYaz, akisMuhabirGonder, akisUydurma, akisZaman, akisUlke, akisKitapYazdir, akisKitapPaylas, akisIsYap } from "./akis-ek.js?v=8.45.0";
import {
  selectBobProject, createBobProject, deleteBobProject, toggleBobMemoryPanel, setBobDraftText, clearBobPhoto, handleBobPhotoSelect, toggleBobVoiceInput, speakBobMessage, addBobMaterialsToShopping, askBobQuick, sendBobMessage
} from "./ustabob.js?v=8.45.0";
import {
  renderGebelik, getPregnancyHomeBanner, setGebelikTab, haftaDuzenle, haftaKaydet,
  toggleSupplementToday, addCustomSupplement, removeSupplement, toggleSymptomToday, askPregnancySafetyAI,
  addPregnancyAppointment, deletePregnancyAppointment, addDoctorQuestion, toggleDoctorQuestion, deleteDoctorQuestion,
  addKickTap, saveKickSession, resetKickSession, toggleContractionTimer, clearContractions,
  setBagCatFilter, toggleBagItem, addBagItem, deleteBagItem, addBabyName, toggleBabyNameLike, deleteBabyName, toggleGebelikUiFlag, copyDoctorSummary, getUpcomingPregnancyAlerts
} from "./gebelik.js?v=8.45.0";
import {
  getCurrentFilmTab, renderFilm, setFilmTab, setFilmRecMode, setFilmRecMood, setFilmRecMaxMin, setFilmRecPlatform, toggleFilmHiddenGem, toggleFilmFilters, toggleFilmBlindMode, revealFilmBlindCard, setFilmListFilter, setFilmPlatformFilter, setFilmListQuery, setFilmListSort, toggleOwnedPlatform, openFilmTrailer, refreshAllMissingFilmMeta, clearFilmSearch, searchTMDB, searchTMDBPerson, addFilmManualEncoded, saveFilm, updateFilmRate, toggleFilmFavorite, setFilmStatus, toggleFilmStatus, removeFilm, sendFilmToPartner, respondFilmShare, runFilmQuickScenario, findSimilarFilms, getRecommendations, replaceFilmRec, setTrendingTab, loadTrendingAndVizyon, spinTonightWheel, startTonightDuel, pickDuelWinner, resetTonightPicker, refreshFilmMeta, stepTvProgress, getUpcomingTvAlerts, setTasteMode, setTasteFilter, dismissCoupleMatchBanner, rateTasteCard, wantTasteCard, skipTasteCard, undoTasteCard, resetTasteSkipped, getCoupleFilmMatches
} from "./film.js?v=8.45.0";
import {
  renderPlaces, setMekanTab, setPlaceStatusFilter, setPlaceFilterEncoded, fillPlaceFormWithGPS, addPlace, togglePlaceStatus, editPlace, removePlace, locateNearMeOnMap, showOnMap, setDiscoverRadius, setDiscoverCategory, setDiscoverMode, setDiscoverCenterGPS, setDiscoverCenterManual, runDiscoverSearch, addDiscoveredToWishlist
} from "./mekan.js?v=8.45.0";
import {
  detectAisle, getPendingTasks, renderHomePendingTasks, registerSmartHomeTaskProvider, completeTaskFromHome, renderSharedList, setListDate, setTaskRangeMode, shiftTaskPeriod, toggleTaskForDate, setListMode, setTaskFilter, selectTaskAssignee, toggleRoutineForm, quickAddFrequentItem, addSharedItem, cycleItemAisle, cycleTaskAssignee, toggleSharedItem, editSharedItem, deleteSharedItem, clearCompletedShopping, moveOverdueTasksToToday, moveBacklogToToday, addRoutineTask, deleteRoutineTask, onRoutineFreqChange, toggleSupermarketMode, shareShoppingWhatsApp, setKisiselSubTab, setKisiselNoteFilter, selectKisiselNoteTag, selectKisiselTaskTag, addPersonalNote, editPersonalNote, cyclePersonalNoteTag, deletePersonalNote, copyPersonalNotes, addPersonalTask, togglePersonalTask, editPersonalTask, deletePersonalTask, clearCompletedPersonalTasks, clearPersonalAiBox, copyPersonalAiBox, generatePersonalAiPlan
} from "./liste.js?v=8.45.0";
import { ninniyeEkle,
  renderMuzik, setMusicNote, setManualSearchQuery, setMuzikTab, secMuzik, muzikSarkiMenu, muzikListeMenu, sanatciOnerme, antrenmanListesi, setMusicStyle, setMusicLang, setMusicEra, setMusicArc, setGymSubtype, setMusicCount, setMusicHours, setFavMoodFilter, toggleBlindMode, revealBlindTrack, runMusicQuickScenario, renameMusicPlaylist, copyMusicPlaylist, generateMusicRecommendations, extendMusicPlaylist, generateCoupleBlend, generateSimilarPlaylist, replaceMusicTrack, dislikeMusicTrack, restoreDislikedTrack, loadHistoryPlaylist, deleteHistoryPlaylist, saveCurrentPlaylist, saveHistoryPlaylist, loadSavedPlaylist, renameSavedPlaylist, deleteSavedPlaylist, exportSavedPlaylistToAppleMusic, toggleFavoriteTrack, toggleCoupleTrack, saveShareToFavorites, addShareToCouple, sendTrackToPartner, dismissMusicShare, searchManualTrack, clearManualSearch, addManualSearchResult, exportToAppleMusicShortcut, playTrackPreview, togglePlaylistPreview, stepPlaylistPreview, stopPlaylistPreview
} from "./muzik.js?v=8.45.0";
import {
  renderSeyahat, setSeyahatTab, selectTrip, toggleNewTripForm, createTrip, deleteTrip, addTripBooking, deleteTripBooking, addItineraryItem, toggleItineraryItem, deleteItineraryItem, setPackingOwner, addPackingItem, applyPackingTemplate, generateSmartPackingList, applySmartPackingSuggestions, clearSmartPackingSuggestions, togglePackingItem, deletePackingItem, fetchLiveRates, updateFxAmountLive, updateFxCalc, swapFxCurrencies, sharePackingWhatsApp, setMenuTransCurrency, handleMenuTranslatorPhoto
} from "./seyahat.js?v=8.45.0";
import {
  renderEv, setEvTab, setExpenseMonth, editCategoryBudget, handleBankCsvImport, handleBankScreenshotImport, handleReceiptPhotoImport, registerEvHooks, deleteExpenseItem, shareExpenseSummaryWhatsApp, addBill, toggleBillPaid, editBill, deleteBill, addVehicleItem, deleteVehicleItem, getUpcomingEvAlerts, loadPriceWatchData, getPriceWatchAlerts, searchProductCandidates, clearRadarCandidates, toggleManualRadarForm, selectProductCandidate, addManualPriceWatch, editPriceWatchTarget, deletePriceWatch, loadSmartHomeData, getSmartHomeAlerts, resetDeviceCare, editDeviceCareCycle, setSmartHomeSubTab, setSmartHomeTrendMetric, evSahneAc, evSahneAdim, evSahneCalistir, evOdaSec, evOdaAdi, evOdaSupur, sendCatSummaryNtfy, triggerLiveSmartHomeFetch, sendSmartHomeCommand, saveSmartHomePat, clearSmartHomePat, renderSmartHomeView, openSmartHomeConfirmModal, closeSmartHomeConfirmModal, confirmSmartHomeAction, completeSmartHomeTask, selectPetZeroPortion
} from "./ev.js?v=8.45.0";
import {
  renderEtkinlik, setEtkinlikTab, setEventFilter, addEvent, editEvent, deleteEvent, exportEventToICS, getUpcomingEventAlerts, loadNowPlayingTR, setVizyonSearch, planCinemaFromMovie, saveVizyonToFilmList, transferCinemaEventToFilm, transferRestaurantEventToPlace, dismissEventTransfer, shareEventWhatsApp, addSpecialDay, editSpecialDayGift, deleteSpecialDay, addTimeCapsule, openTimeCapsule, deleteTimeCapsule, setIkimizSubTab, setPulseScoreDraft, submitCouplePulse, toggleHuntCreateForm, createTreasureHunt, submitHuntStageAnswer, deleteTreasureHunt, loadAnkaraRadarData, addAnkaraRadarKeyword, removeAnkaraRadarKeyword, addAnkaraEventToAgenda
} from "./etkinlik.js?v=8.45.0";
import {
  registerHavaHook, renderHava, refreshWeather, useMyLocationWeather, searchWeatherCity, addWeatherLocationFromSearch, selectWeatherLocation, removeWeatherLocation, toggleWeatherModelCompare, initHomeWeatherSilent, renderHomeWeatherStrip
} from "./hava.js?v=8.45.0";
import {
  checkSundaySummaryBanner, openWeeklySummaryModal, closeWeeklySummaryModal, generateWeeklySummary
} from "./komuta.js?v=8.45.0";
import {
  registerPs5Hook, isPs5EnabledForProfile, loadPs5Deals, setPs5Tab, setPs5DealFilter, setPs5DealSearch, togglePs5HideAddOns, togglePs5IgnoredBox, togglePs5OwnedBox, markPs5DealOwned, ignorePs5Deal, unignorePs5Deal, bulkAddPs5Owned, setPs5RecGenre, setPs5RecPace, addPs5Game, addPs5GameFromDeal, editPs5Game, togglePs5Owned, deletePs5Game, addPs5Release, deletePs5Release, getPs5DealAlerts, generatePs5Recommendations, renderPs5
} from "./ps5.js?v=8.45.0";
import {
  openToolsModal, closeToolsModal, setToolsTab, setWheelCat, addCustomActivity, spinActivityWheel, suggestAiWheelIdea, addQuickCard, copyQuickCard, deleteQuickCard, saveParkingPinGPS, clearParkingPin, setScannerMode, handleScannerPhoto, clearScannerPhoto, runSmartScanner, openCoachModal, closeCoachModal, clearCoachChat, sendCoachMessage, openMonthlyReportModal, closeMonthlyReportModal, setMonthlyReportOffset, shareMonthlyReportWhatsApp, copyScannerResult, setCarkSubTab, startCoupleBracket, pickBracketChoice, resetCoupleBracket, updateBillSplitField, shareBillSplitWhatsApp, setBillWheelMode, addBillWheelPerson, removeBillWheelPerson, spinBillWheel
} from "./araclar.js?v=8.45.0";
import {
  renderKitap, setKitapTab, setKitapFilter, setKitapSearch, toggleBookAddPanel, searchBooksOnline, addBookFromSearch, addBookManual, handleShelfPhotoSelect, toggleShelfCandidate, confirmShelfBooks, startBookIsbnCamera, stopBookIsbnCamera, lookupBookIsbn, openBookDetail, closeBookDetail, toggleBookOwned, setBookStatus, updateBookPage, rateBook, editBookLentTo, sendBookToPriceRadar, deleteBook, setBookAiTarget, setBookAiMode, generateBookRecommendations, addRecBookToWishlist, addRecBookToRadar, editBookGoal, refreshMissingBookCovers, editBookCoverUrl, handleBookQuotePhoto, addBookQuoteManual, deleteBookQuote
} from "./kitap.js?v=8.45.0";
import {
  setMedSymptomFilter, setMedSearchQuery, toggleMedAddForm, addMedicineManual, handleMedPhotoScan, editMedicineExpiry, deleteMedicine, getExpiringMedicineAlerts
} from "./ilac.js?v=8.45.0";
import {
  registerBitkiHooks, togglePlantAddForm, addPlantManual, handleIdentifyPlantPhoto, handleLeafDoctorPhoto, logPlantAction, deletePlant, getPlantAlerts
} from "./bitki.js?v=8.45.0";
import {
  selectLabMarker, toggleLabManualForm, toggleLabTextImport, addLabTestManual, handleLabPhotoImport, handleLabTextImport, deleteLabTest
} from "./enabiz.js?v=8.45.0";
import {
  setCuriositySubView, setCuriosityTopic, stepCuriosityCard, loadMoreCuriosityCards, toggleCuriosityFavorite
} from "./merak.js?v=8.45.0";


const APP_VERSION = "8.45.0 (23 Ara 07:33 — Günün oyunları: her gün gizemin yanında dört oyun, haftalık puan)"
let currentView = "home";
let navHistory = [];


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

function renderBottomNav() {
  const nav = document.getElementById("bottomNav");
  if (!nav) return;
  const tabs = getNormalizedBottomTabs();
  const byId = Object.fromEntries(getAvailableNavModules().map(m => [m.id, m]));

  const items = [
    { id: "home", icon: "🏠", label: "Ana Sayfa" },
    ...tabs.map(id => byId[id])
  ];
  // Ortadaki düğme JARVIS: dokununca canlı konuşma açılır.
  if (!klasikMi()) items.splice(2, 0, { id: "canli", icon: kilik()?.ikon || "🎙️", label: "JARVIS" });
  nav.style.gridTemplateColumns = `repeat(${items.length}, 1fr)`;

  nav.innerHTML = items.map(item => `
    <button type="button" class="bnav-btn ${item.id === "canli" ? `kk-jarvis ${jarvisHali()}` : currentView === item.id ? "active" : ""}" onclick="${item.id === "canli" ? "canliAc()" : item.id === "home" ? "goHome()" : `openApp('${item.id}')`}">
      <span class="bnav-icon">${item.icon}</span>
      <span class="bnav-label">${escapeHtml(item.label)}</span>
    </button>
  `).join("");
}

function populateBottomTabSelectors() {
  const tabs = getNormalizedBottomTabs();
  [0, 1, 2].forEach(idx => {
    const sel = document.getElementById(`cfgBottomTab${idx}`);
    if (!sel) return;
    sel.innerHTML = getAvailableNavModules().map(m =>
      `<option value="${m.id}" ${tabs[idx] === m.id ? "selected" : ""}>${m.icon} ${escapeHtml(m.label)}</option>`
    ).join("");
  });
}

function saveBottomTabsFromSettings() {
  const picked = [0, 1, 2].map(i => document.getElementById(`cfgBottomTab${i}`)?.value).filter(Boolean);
  if (picked.length === 3) {
    state.config.bottomTabs = picked;
    saveLocal();
    renderBottomNav();
    pushPersonalToCloud();
    showToast("Alt çubuk kısayolları güncellendi!", { type: "success" });
  }
}


// ================= GLOBAL SPOTLIGHT SEARCH =================
function openGlobalSearch() {
  const m = document.getElementById("searchModal");
  if (!m) return;
  m.classList.remove("hidden");
  const inp = document.getElementById("globalSearchInput");
  if (inp) {
    inp.value = "";
    runGlobalSearch("");
    setTimeout(() => inp.focus(), 40);
  }
}

function closeGlobalSearch() {
  document.getElementById("searchModal")?.classList.add("hidden");
}

function jumpFromSearch(mod, sub) {
  closeGlobalSearch();
  openApp(mod);
  if (mod === "liste" && sub === "kisisel") setListMode("kisisel");
}

function runGlobalSearch(rawQuery) {
  const box = document.getElementById("globalSearchResults");
  if (!box) return;
  const q = String(rawQuery || "").trim().toLowerCase();
  if (q.length < 2) {
    box.innerHTML = `<div class="muted">En az 2 harf yaz (örn. elektrik, dune, süt, ankara)...</div>`;
    return;
  }
  const hits = [];
  (state.films || []).forEach(f => {
    if ((f.title || "").toLowerCase().includes(q)) {
      hits.push({ mod: "film", icon: "🎬", title: f.title, sub: f.status === "izledim" ? `İzlendi (${f.myRate || "-"}⭐)` : "İzlenecek" });
    }
  });
  (state.places || []).filter(p => !p.deleted).forEach(p => {
    if ((p.name || "").toLowerCase().includes(q) || (p.note || "").toLowerCase().includes(q) || (p.city || "").toLowerCase().includes(q)) {
      hits.push({ mod: "mekan", icon: "🍽️", title: p.name, sub: `${p.status === "wishlist" ? "Gidilecek" : "Gidildi"}${p.city ? " • " + p.city : ""}` });
    }
  });
  Object.entries(state.shared.alisveris || {}).forEach(([d, arr]) => {
    (arr || []).filter(x => !x.deleted && (x.text || "").toLowerCase().includes(q)).forEach(x => {
      hits.push({ mod: "liste", icon: "🛒", title: x.text, sub: `Alışveriş • ${d}` });
    });
  });
  Object.entries(state.shared.gorev || {}).forEach(([d, arr]) => {
    (arr || []).filter(x => !x.deleted && (x.text || "").toLowerCase().includes(q)).forEach(x => {
      hits.push({ mod: "liste", icon: "✅", title: x.text, sub: `Görev • ${d}` });
    });
  });
  (state.personalNotes || []).filter(n => (n.text || "").toLowerCase().includes(q) || (n.tag || "").toLowerCase().includes(q)).forEach(n => {
    hits.push({ mod: "liste", subTab: "kisisel", icon: "📝", title: n.text, sub: `Bana Özel Not • ${n.tag || "Kişisel"}` });
  });
  (state.personalTasks || []).filter(t => (t.text || "").toLowerCase().includes(q)).forEach(t => {
    hits.push({ mod: "liste", subTab: "kisisel", icon: "🔒", title: t.text, sub: `Kişisel Görev • ${t.tag || "İş"}` });
  });
  (state.shared.bills || []).filter(b => !b.deleted && (b.name || "").toLowerCase().includes(q)).forEach(b => {
    hits.push({ mod: "ev", icon: "💡", title: b.name, sub: `${b.amount || 0} ₺ • Ayın ${b.dueDay}. günü` });
  });
  (state.shared.expenses || []).filter(e => !e.deleted && ((e.merchant || "").toLowerCase().includes(q) || (e.category || "").toLowerCase().includes(q))).slice(0, 10).forEach(e => {
    hits.push({ mod: "ev", icon: "💳", title: e.merchant, sub: `${e.amount} ₺ • ${e.date} • ${e.category}` });
  });
  (state.shared.events || []).filter(ev => !ev.deleted && ((ev.title || "").toLowerCase().includes(q) || (ev.venue || "").toLowerCase().includes(q))).forEach(ev => {
    hits.push({ mod: "etkinlik", icon: "🎟️", title: ev.title, sub: `${ev.date}${ev.venue ? " • " + ev.venue : ""}` });
  });
  (state.shared.trips || []).filter(t => !t.deleted && (t.title || "").toLowerCase().includes(q)).forEach(t => {
    hits.push({ mod: "seyahat", icon: "✈️", title: t.title, sub: `${t.startDate || ""} – ${t.endDate || ""}` });
  });
  if (isPs5EnabledForProfile()) {
    (state.ps5?.games || []).filter(g => (g.name || "").toLowerCase().includes(q)).forEach(g => {
      hits.push({ mod: "ps5", icon: "🎮", title: g.name, sub: g.owned ? "Kütüphanede" : (g.targetPrice ? `Hedef ${g.targetPrice} ₺` : "PS5 Takipte") });
    });
  }

  if (!hits.length) {
    box.innerHTML = `<div class="muted">"${escapeHtml(rawQuery)}" için sonuç bulunamadı.</div>`;
    return;
  }
  box.innerHTML = hits.slice(0, 20).map(h => `
    <div class="list-item" style="cursor:pointer;" onclick="jumpFromSearch('${h.mod}','${h.subTab || ""}')">
      <div style="min-width:0;flex:1;">
        <div style="font-weight:600;font-size:14px;">${h.icon} ${escapeHtml(h.title)}</div>
        <div class="muted" style="font-size:11px;">${escapeHtml(h.sub)}</div>
      </div>
      <span class="muted">→</span>
    </div>`).join("");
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
const UYARI_SEKME = { ev: setEvTab, etkinlik: (t) => { setEventFilter("yaklasan"); if (t === "kapsul") setIkimizSubTab("kapsul"); setEtkinlikTab(t); }, akilliev: setSmartHomeSubTab, film: setFilmTab, gebelik: setGebelikTab, ps5: setPs5Tab };
// Yaklaşan satırına dokununca ilgili sayfanın doğru sekmesi açılır ve o kayıt ekrana getirilip parlatılır.
function uyariyaGit(i) {
  const a = uyariListesi[i];
  if (!a) return;
  const [ekran, sekme, kayit, taslak] = a.git || [a.kind || "home"];
  if (taslak) setJarvisDraft(taslak);
  if (ekran === "araclar") openToolsModal(sekme);
  else openApp(ekran);
  if (ekran === "jarvis") {
    if (sekme) jarvisPanel(sekme);
  } else if (sekme) UYARI_SEKME[ekran]?.(sekme);
  if (!kayit) return;
  let kez = 0;
  const bul = () => {
    const el = document.querySelector(`[data-kayit="${CSS.escape(kayit)}"]`);
    if (!el) { if (++kez < 8) setTimeout(bul, 150); return; }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.add("kayit-parla");
    setTimeout(() => el.classList.remove("kayit-parla"), 2600);
  };
  setTimeout(bul, 60);
}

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
  const alerts = [...getUpcomingPregnancyAlerts(), ...getUpcomingEvAlerts(), ...getUpcomingTvAlerts(), ...getUpcomingEventAlerts(), ...getPs5DealAlerts(), ...getPriceWatchAlerts(), ...getExpiringMedicineAlerts(), ...getPlantAlerts(), ...randevuUyarilari(), ...deneyUyarisi(), ...sistemUyarilari()];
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
  const homePregTxt = document.getElementById("homePregnancyText");
  const homePregBadge = document.getElementById("homePregnancyBadge");
  if (homePregTxt) {
    try {
      const pb = getPregnancyHomeBanner();
      homePregTxt.textContent = pb.text;
      if (homePregBadge) homePregBadge.textContent = pb.badge;
    } catch {}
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
  ["jarvis", "akis", "spor", "beslenme", "vucut", "gebelik", "film", "mekan", "liste", "muzik", "seyahat", "akilliev", "ev", "etkinlik", "kitap"].forEach(id => {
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
  haftasonu: ["jarvis", "akis", "mekan", "film", "etkinlik", "ps5", "seyahat", "hava"]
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
    const validViews = ["jarvis", "akis", "spor", "beslenme", "vucut", "film", "mekan", "liste", "muzik", "seyahat", "akilliev", "ev", "etkinlik", "kitap", "hava", "ps5", "gebelik"];
    if (validViews.includes(openTarget)) {
      openApp(openTarget);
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
    const amt = parseFloat(String(params.get("amount") || "").replace(",", "."));
    const merchant = (params.get("merchant") || text || "Hızlı Harcama").trim();
    if (amt > 0) {
      if (!Array.isArray(state.shared.expenses)) state.shared.expenses = [];
      state.shared.expenses.unshift({
        id: now, updatedAt: now, date: today,
        merchant: merchant.slice(0, 80),
        amount: Math.round(amt * 100) / 100,
        category: params.get("cat") || "Market",
        owner: profileDisplayName(),
        source: "Kestirme"
      });
      saveLocal();
      pushSharedToCloud(true);
      openApp("ev");
      setEvTab("harcama");
      showToast(`💳 ${merchant} (${amt} ₺) harcamaya eklendi!`, { type: "success", duration: 3800 });
    }
  }
  clearUrl();
}

function showView(name) {
  if (name !== currentView) jarvisSirOrt();
  if (currentView === "akis" && name !== "akis") akisBirak();
  if (kkPanelAcik()) kkPanelKapat();
  currentView = name;
  document.body.dataset.ekran = name;
  ["home", "jarvis", "spor", "beslenme", "vucut", "akis", "film", "mekan", "liste", "muzik", "seyahat", "akilliev", "ev", "etkinlik", "kitap", "hava", "ps5", "gebelik"].forEach(v => {
    document.getElementById("view-" + v)?.classList.add("hidden");
  });
  document.getElementById("view-" + name)?.classList.remove("hidden");
  document.body.classList.toggle("akis-fullscreen", name === "akis");
  const isHome = name === "home";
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
  showView("home");
  window.scrollTo({ top: 0, behavior: "instant" });
}

function antrenmanMuzigi() {
  openApp("muzik");
  antrenmanListesi();
}

// Araçlar'daki "Dolap" düğmesi Mutfak'taki dolap ekranını açar; aynı iş iki yerde durmasın.
function dolapAc() {
  closeToolsModal();
  openApp("beslenme");
  mutfakPanel("dolap", true);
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
  navHistory.push(currentView);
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
  if (name === "hava") refreshWeather(false);
  if (name === "kitap") { renderKitap(); refreshMissingBookCovers(false); }
  if (name === "ps5") { renderPs5(); loadPs5Deals(false); }
  if (name === "gebelik") { renderGebelik(); }
}

function openNutritionFromHome() {
  setNutritionDateToday();
  openApp("beslenme");
}


const ZEYNEP_LOVE_NOTES = [
  "İyi ki varsın Zeynep, hem hayatımın en güzel yol arkadaşı hem de dünyanın en harika annesi oluyorsun. 💛",
  "Bugün kendine ekstra nazik davran; içinde kocaman bir mucize büyütüyorsun. ✨",
  "Gülüşün hâlâ evin en güzel ışığı — bugün bolca dinlenmeyi unutma. 🌸",
  "Seni her gün biraz daha çok seviyorum; yakında üç kişi olacağımız için çok şanslıyım. 🤍",
  "Bebeğimiz şimdiden çok şanslı, çünkü senin gibi sıcacık bir annesi olacak. 🌷",
  "Yorulduğun an hiç çekinme, bırak her işi ben halledeyim — sen sadece keyfine bak. ☕",
  "Hamilelik sana o kadar çok yakıştı ki, her baktığımda yeniden hayran oluyorum. ✨",
  "Bugün canın ne çekerse hiç düşünmeden söyle, akşam anında kapıda. 🍓",
  "Küçük havucumuzla birlikte ikiniz de benim en kıymetlimsiniz. 💛",
  "Seninle aynı evi, aynı hayalleri ve şimdi de bu yolculuğu paylaşmak paha biçilemez. 🏡",
  "Bir yudum su iç, derin bir nefes al ve ne kadar güçlü bir kadın olduğunu hatırla. 💧",
  "Bazen yorucu geçebilir ama bil ki her anında sırtını yaslayabileceğin yerdeyim. 🤍",
  "Sesin, kahkahan, varlığın... Eve girdiğim an tüm yorgunluğumu alan tek şey sensin. 🌙",
  "Dünyanın en güzel serüvenine birlikte çıkıyoruz, elin hep elimde. 💫",
  "Bugün sadece senin günün olsun — ayaklarını uzat, keyfini çıkar. 🛋️",
  "Kalbinin güzelliği bebeğimize de geçecek, bundan hiç şüphem yok. 🌷",
  "İyi ki benim eşimsin; seninle yaşlanmak zaten güzeldi, şimdi anne-baba olmak ayrı güzel. 💛",
  "Kendini hiç yorma, bugün her şey bekleyebilir ama senin huzurun beklemez. ☁️",
  "Her yeni haftada biraz daha yaklaşıyoruz; bu süreçteki sabrına ve zarafetine hayranım. ✨",
  "Akşam güzel bir film, sıcak bir çay ve senin yanın — daha güzel bir plan yok. 🎬",
  "Unutma, mükemmel olmaya çalışmana gerek yok; olduğun halinle zaten harikasın. 🤍",
  "Sen gülümseyince evin havası değişiyor, bugün de bolca gülümse olur mu? 😊",
  "Bu 9 ayın kahramanı sensin, ben sadece en büyük hayranınım. 🏆",
  "Canın bir şey istediğinde saat kaç olursa olsun söyle, görevim o! 🌙",
  "İkinizi de kollarıma alacağım günü sabırsızlıkla bekliyorum. 💛",
  "Bugün aynaya bakıp kendine teşekkür et; harika bir iş çıkarıyorsun. 🌸",
  "Senin yanında her günüm daha anlamlı, iyi ki hayatımdasın Zeynep. ✨",
  "Küçük bir mola ver, omuzlarını gevşet — her şey yolunda ve çok güzel gidiyor. 🌿",
  "Hayatımdaki en doğru karar, en güzel 'evet'im sensin. 💍",
  "Bebeğimiz doğduğunda ona ilk anlatacağım şey, annesinin ne kadar özel biri olduğu olacak. 🤍"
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

function openQuickHubModal() { document.getElementById("quickHubModal")?.classList.remove("hidden"); }
function closeQuickHubModal() { document.getElementById("quickHubModal")?.classList.add("hidden"); }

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
  if (ad === "kitap") renderKitap();
  if (ad === "gebelik") renderGebelik();
  if (ad === "hava") renderHava();
}

function goBack() {
  if (jarvisPencereAcik()) { jarvisPencereKapat(); return; }
  const searchM = document.getElementById("searchModal");
  if (searchM && !searchM.classList.contains("hidden")) { closeGlobalSearch(); return; }
  const matchM = document.getElementById("matchModal");
  if (matchM && !matchM.classList.contains("hidden")) { closeMatchModal(); return; }
  const weeklyM = document.getElementById("weeklySummaryModal");
  if (weeklyM && !weeklyM.classList.contains("hidden")) { closeWeeklySummaryModal(); return; }
  const targetsM = document.getElementById("targetsModal");
  if (targetsM && !targetsM.classList.contains("hidden")) { closeTargetsModal(); return; }
  const kocM = document.getElementById("kocModal");
  if (kocM && !kocM.classList.contains("hidden")) { closeKoc(); return; }
  const altM = document.getElementById("altModal");
  if (altM && !altM.classList.contains("hidden")) { closeAltModal(); return; }
  const setM = document.getElementById("settingsModal");
  if (setM && !setM.classList.contains("hidden")) { closeSettings(); return; }
  const bcM = document.getElementById("barcodeModal");
  if (bcM && !bcM.classList.contains("hidden")) { closeBarcodeScanner(); return; }
  const qhM = document.getElementById("quickHubModal");
  if (qhM && !qhM.classList.contains("hidden")) { closeQuickHubModal(); return; }
  const tlM = document.getElementById("toolsModal");
  if (tlM && !tlM.classList.contains("hidden")) { closeToolsModal(); return; }
  const coM = document.getElementById("coachModal");
  if (coM && !coM.classList.contains("hidden")) { closeCoachModal(); return; }
  const mrM = document.getElementById("monthlyReportModal");
  if (mrM && !mrM.classList.contains("hidden")) { closeMonthlyReportModal(); return; }
  const erM = document.getElementById("errorLogModal");
  if (erM && !erM.classList.contains("hidden")) { closeErrorLogModal(); return; }
  if (currentView === "akis" && handleAkisBack()) return;
  if (currentView === "home") return;
  const prev = navHistory.pop() || "home";
  showView(prev);
  ekranCiz(prev);
  if (prev === "ps5") {
    if (isPs5EnabledForProfile()) renderPs5();
    else showView("home");
  }
}

// ================= DEVICE PAIRING (1-CODE SYNC) =================
function encodeUtf8Base64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin);
}

function decodeUtf8Base64(b64) {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function copyPairingCode() {
  const payload = {
    room: state.config.room || "ARSLAN",
    firebaseRaw: state.config.firebaseRaw || "",
    tmdbKey: state.config.tmdbKey || "",
      omdbKey: state.config.omdbKey || "",
    geminiKey: state.config.geminiKey || "",
    appleMusicGym: state.config.appleMusicGym || "",
    appleMusicVolleyball: state.config.appleMusicVolleyball || ""
  };
  const code = "ARSLAN-PAIR:" + encodeUtf8Base64(JSON.stringify(payload));
  try {
    await navigator.clipboard.writeText(code);
    showToast("Eşleştirme kodu panoya kopyalandı! Diğer telefona yapıştırabilirsin.", { type: "success", duration: 3600 });
  } catch {
    prompt("Kodu manuel kopyala:", code);
  }
}

async function pastePairingCode() {
  let raw = "";
  try {
    if (navigator.clipboard && navigator.clipboard.readText) {
      raw = (await navigator.clipboard.readText()) || "";
    }
  } catch {}
  if (!raw || !raw.trim().startsWith("ARSLAN-PAIR:")) {
    raw = prompt("Diğer telefondan aldığın ARSLAN-PAIR:... kodunu buraya yapıştır:") || "";
  }
  const trimmed = raw.trim();
  if (!trimmed) return;
  try {
    const b64 = trimmed.startsWith("ARSLAN-PAIR:") ? trimmed.slice("ARSLAN-PAIR:".length) : trimmed;
    const data = JSON.parse(decodeUtf8Base64(b64));
    if (!data || typeof data !== "object") throw new Error("Geçersiz veri");
    if (data.room) state.config.room = String(data.room).replace(/\s+/g, "").toUpperCase();
    if (data.firebaseRaw !== undefined) state.config.firebaseRaw = String(data.firebaseRaw);
    if (data.tmdbKey !== undefined) state.config.tmdbKey = String(data.tmdbKey);
    if (data.omdbKey !== undefined) state.config.omdbKey = String(data.omdbKey);
    if (data.geminiKey !== undefined) state.config.geminiKey = String(data.geminiKey);
    if (data.appleMusicGym !== undefined) state.config.appleMusicGym = String(data.appleMusicGym);
    if (data.appleMusicVolleyball !== undefined) state.config.appleMusicVolleyball = String(data.appleMusicVolleyball);
    saveLocal();
    // Reflect immediately in open Settings fields
    document.getElementById("cfgRoom").value = state.config.room || "ARSLAN";
    document.getElementById("cfgFirebase").value = state.config.firebaseRaw || "";
  if (document.getElementById("cfgAuthEmail")) document.getElementById("cfgAuthEmail").value = state.config.authEmail || "";
  if (document.getElementById("cfgAuthPass")) document.getElementById("cfgAuthPass").value = state.config.authPass || "";
    document.getElementById("cfgTmdb").value = state.config.tmdbKey || "";
    if (document.getElementById("cfgOmdb")) document.getElementById("cfgOmdb").value = state.config.omdbKey || "";
    document.getElementById("cfgGemini").value = state.config.geminiKey || "";
  const ntfyEl = document.getElementById("cfgNtfyTopic");
  if (ntfyEl) ntfyEl.value = state.config.ntfyTopic || "";
    document.getElementById("cfgMusicGym").value = state.config.appleMusicGym || "";
    document.getElementById("cfgMusicVolley").value = state.config.appleMusicVolleyball || "";
    const res = await initFirebase();
    verifyApiKeys();
initHomeWeatherSilent();
    updateHome();
    if (res.ok) {
      showToast("Cihaz eşleştirildi ve buluta bağlandı!", { type: "success", duration: 3600 });
    } else {
      showToast("Ayarlar aktarıldı. Bağlantı için Kaydet'e bas.", { duration: 3600 });
    }
  } catch {
    showToast("Geçersiz eşleştirme kodu.", { type: "error" });
  }
}


// ================= API KEY LIVE STATUS (TOPBAR & SETTINGS) =================
let lastGeminiStatus = { state: "missing", message: "Girilmedi" };
let lastTmdbStatus = { state: "missing", message: "Girilmedi" };

function renderApiStatusIndicators() {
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

function selectProfile(p) {
  state.config.profile = p;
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
  document.getElementById("cfgGemini").value = state.config.geminiKey || "";
  const ntfyOpenEl = document.getElementById("cfgNtfyTopic");
  if (ntfyOpenEl) ntfyOpenEl.value = state.config.ntfyTopic || "";
  document.getElementById("cfgPinInput").value = "";
  const diag = document.getElementById("cloudDiagBox");
  if (diag) diag.textContent = "";
  renderSecurityStatusInSettings();
  renderApiStatusIndicators();
  document.getElementById("settingsModal").classList.remove("hidden");
}

function closeSettings() { document.getElementById("settingsModal").classList.add("hidden"); }

async function saveSettings() {
  const prevProfile = state.config.profile;
  const pickedTabs = [0, 1, 2].map(i => document.getElementById(`cfgBottomTab${i}`)?.value).filter(Boolean);
  if (pickedTabs.length === 3) state.config.bottomTabs = pickedTabs;
  state.config.appleMusicGym = document.getElementById("cfgMusicGym").value.trim();
  state.config.appleMusicVolleyball = document.getElementById("cfgMusicVolley").value.trim();
  state.config.room = (document.getElementById("cfgRoom").value.trim() || "ARSLAN").replace(/\s+/g, "").toUpperCase();
  state.config.firebaseRaw = document.getElementById("cfgFirebase").value.trim();
  if (document.getElementById("cfgAuthEmail")) state.config.authEmail = document.getElementById("cfgAuthEmail").value.trim();
  if (document.getElementById("cfgAuthPass")) state.config.authPass = document.getElementById("cfgAuthPass").value;
  state.config.tmdbKey = document.getElementById("cfgTmdb").value.trim();
  if (document.getElementById("cfgOmdb")) state.config.omdbKey = document.getElementById("cfgOmdb").value.trim();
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
  updateHome();
  if (prevProfile !== state.config.profile) {
    renderSpor(); renderFilm(); renderMuzik();
    if (currentView === "ps5" && !isPs5EnabledForProfile()) showView("home");
    else if (isPs5EnabledForProfile()) { loadPs5Deals(false); if (currentView === "ps5") renderPs5();
      if (currentView === "gebelik") renderGebelik(); }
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

function deactivateLockFromSettings() {
  if (!confirm("Face ID / PIN kilidini kaldırmak istiyor musun?")) return;
  disableSecurityLock();
  renderSecurityStatusInSettings();
  showToast("Kilit kaldırıldı.");
}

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

function exportBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `arslanlife-yedek-${todayISO()}.json`;
  a.click();
  showToast("JSON yedeği indirildi.", { type: "success" });
}

function importBackup(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      replaceState(JSON.parse(reader.result));
      showToast("Yedek yüklendi, yenileniyor...", { type: "success" });
      setTimeout(() => location.reload(), 600);
    } catch { showToast("Geçersiz yedek dosyası.", { type: "error" }); }
  };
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
      await Promise.all(regs.map(r => r.unregister().catch(() => {})));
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
      !document.getElementById("coachModal")?.classList.contains("hidden") ||
      !document.getElementById("monthlyReportModal")?.classList.contains("hidden") ||
      !document.getElementById("workoutSummaryModal")?.classList.contains("hidden") ||
      !document.getElementById("barcodeModal")?.classList.contains("hidden") ||
      !document.getElementById("weeklySummaryModal").classList.contains("hidden") ||
      !document.getElementById("bookDetailModal")?.classList.contains("hidden") ||
      !document.getElementById("errorLogModal")?.classList.contains("hidden") ||
      !document.getElementById("lockScreen").classList.contains("hidden");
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
    if (window.scrollY <= 0 && t.clientX > 36 && !e.target.closest(".map-box")) {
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
    if (t.clientX <= 36) {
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

function initKeyboardGuard() {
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
    if (currentView === "gebelik") renderGebelik();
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
kilikHook(() => Boolean(state.spor.activeSession) || currentView === "gebelik" || !evdeBekliyor());
setInterval(kilikYokla, 300000);
setTimeout(() => gizemHazirla().then(evDedikodu).catch(() => {}), 60000);
registerJarvisHooks({ onOpenModule: (mod) => openApp(mod), ekran: () => currentView, onMutate: () => { updateHome(); if (currentView !== "home" && currentView !== "jarvis") ekranCiz(currentView); } });
brifingBasla();
fisiltiHook(() => { renderHomeAlerts(); if (currentView === "jarvis") renderJarvis(); });
maceraHook(() => { renderHomeAlerts(); if (currentView === "jarvis") renderJarvis(); });
setTimeout(() => loadAkisFeed(false).catch(() => {}), 50000);
setTimeout(() => maceraHazirla().catch(() => {}), 30000);
anlatanHook(() => { if (currentView === "home") renderHomeAlerts(); });
setTimeout(() => bebekHazirla().then(seyirHazirla).then(sayiHazirla).catch(() => {}), 45000);
yerHook((ekran, tur) => { openApp(ekran); if (tur === "market") setListMode("alisveris"); if (tur === "hastane") setGebelikTab("kontrol"); });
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


// ================= RIGHT-EDGE FLOATING GLASS PILL DOCK =================
let _edgeDockTipTimer = null;
let _edgeDockHoldTimer = null;
let _edgeDockSuppressClick = false;

function getEdgeDockItems() {
  const ps5On = isPs5EnabledForProfile();
  const baseModules = [
    { icon: "🤖", label: "JARVIS", id: "jarvis", act: () => openApp("jarvis") },
    { icon: "📌", label: "Görevler", act: () => { const card = document.getElementById("homePendingTasksCard"); if (card && !card.classList.contains("hidden")) { if (currentView !== "home") goHome(); setTimeout(() => card.scrollIntoView({ behavior: "smooth", block: "center" }), 60); } else { openTasksFromHome(); } } },
    { icon: "🏋️", label: "Spor", id: "spor", act: () => openApp("spor") },
    { icon: "🥗", label: "Beslenme", id: "beslenme", act: () => openApp("beslenme") },
    { icon: "⚖️", label: "Vücut", id: "vucut", act: () => openApp("vucut") },
    { icon: "🎵", label: "Müzik", id: "muzik", act: () => openApp("muzik") },
    { icon: "🔌", label: "Akıllı Ev", id: "akilliev", act: () => openApp("akilliev") },
    { icon: "🛒", label: "Liste", id: "liste", act: () => openApp("liste") },
    { icon: "✈️", label: "Seyahat", id: "seyahat", act: () => openApp("seyahat") },
    { icon: "🎬", label: "Film", id: "film", act: () => openApp("film") },
    { icon: "💰", label: "Ev & Araç", id: "ev", act: () => openApp("ev") }
  ];
  if (ps5On) baseModules.push({ icon: "🎮", label: "PS5", id: "ps5", act: () => openApp("ps5") });

  const topBtn = { icon: "⬆️", label: "En Üste Çık", act: () => window.scrollTo({ top: 0, behavior: "smooth" }) };
  if (currentView === "home") return [topBtn, ...baseModules];

  const subMap = {
    muzik: [
      { icon: "✨", label: "Mod Keşfi", act: () => setMuzikTab("kesfet") },
      { icon: "⭐", label: "Kayıtlılar", act: () => setMuzikTab("favori") },
      { icon: "💑", label: "İkimiz", act: () => setMuzikTab("ortak") }
    ],
    akilliev: [
      { icon: "🏠", label: "Ev", act: () => setSmartHomeSubTab("cihazlar") },
      { icon: "📊", label: "Son 14 gün", act: () => document.querySelector(".sh-trend-card")?.scrollIntoView({ behavior: "smooth", block: "center" }) },
      { icon: "🧹", label: "Bakım", act: () => { setSmartHomeSubTab("cihazlar"); document.getElementById("evBakim")?.scrollIntoView({ behavior: "smooth", block: "center" }); } }
    ],
    spor: [
      { icon: "💪", label: "Antrenman", act: () => setSporTab("aktif") },
      { icon: "😴", label: "Uyku", act: () => openApp("vucut") },
      { icon: "📈", label: "Gelişim", act: () => setSporTab("analitik") }
    ],
    liste: [
      { icon: "🛒", label: "Market", act: () => setListMode("market") },
      { icon: "✅", label: "Görevler", act: () => setListMode("gorev") },
      { icon: "📝", label: "Kişisel", act: () => setListMode("kisisel") }
    ],
    ev: [
      { icon: "💳", label: "Giderler", act: () => setEvTab("gider") },
      { icon: "🧾", label: "Faturalar", act: () => setEvTab("fatura") },
      { icon: "🚗", label: "Araç", act: () => setEvTab("arac") }
    ]
  };
  const subs = subMap[currentView] || [];
  const quickSwitch = [
    { icon: "🏠", label: "Ana Sayfa", act: () => goHome() },
    { icon: "🤖", label: "JARVIS", id: "jarvis", act: () => openApp("jarvis") },
    { icon: "🎵", label: "Müzik", id: "muzik", act: () => openApp("muzik") },
    { icon: "🔌", label: "Akıllı Ev", id: "akilliev", act: () => openApp("akilliev") },
    { icon: "🛒", label: "Liste", id: "liste", act: () => openApp("liste") },
    { icon: "🏋️", label: "Spor", id: "spor", act: () => openApp("spor") }
  ];
  return [topBtn, ...subs, ...(subs.length ? [{ sep: true }] : []), ...quickSwitch];
}

function showEdgeDockTip(text, yPx) {
  const tip = document.getElementById("edgeDockTip");
  if (!tip) return;
  tip.textContent = text;
  if (typeof yPx === "number") tip.style.top = `${Math.max(70, Math.min(window.innerHeight - 80, yPx))}px`;
  tip.classList.add("show");
  clearTimeout(_edgeDockTipTimer);
  _edgeDockTipTimer = setTimeout(() => tip.classList.remove("show"), 1100);
}

function renderEdgeDock() {
  const pill = document.getElementById("edgeDockPill");
  if (!pill) return;
  const items = getEdgeDockItems();
  window._edgeDockActions = items;
  pill.innerHTML = items.map((it, idx) => {
    if (it.sep) return `<div class="edge-dock-sep"></div>`;
    const isActive = it.id && currentView === it.id;
    return `<button type="button" class="edge-dock-btn ${isActive ? "active" : ""}" data-dock-idx="${idx}" aria-label="${escapeHtml(it.label)}">${it.icon}</button>`;
  }).join("");
}

function openEdgeDock() {
  renderEdgeDock();
  document.body.classList.add("edge-dock-open");
}

function closeEdgeDock() {
  document.body.classList.remove("edge-dock-open");
  document.getElementById("edgeDockTip")?.classList.remove("show");
}

function initEdgeDock() {
  const zone = document.getElementById("edgeDockZone");
  const pill = document.getElementById("edgeDockPill");
  if (!zone || !pill) return;

  let edgeStartX = null;
  let edgeStartY = null;
  let edgeHoriz = false;
  document.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1 || isOverlayOpen() || document.body.classList.contains("edge-dock-open")) return;
    const tx = e.touches[0].clientX;
    const ty = e.touches[0].clientY;
    // Yalnız renkli çizginin hizasından, kenardan çekince: sağdaki düğmelere basmak ya da sayfa kaydırmak menüyü açmaz.
    if (tx >= window.innerWidth - 24 && Math.abs(ty - window.innerHeight / 2) < 95) {
      edgeStartX = tx;
      edgeStartY = ty;
      edgeHoriz = false;
    } else {
      edgeStartX = null;
    }
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (edgeStartX === null || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - edgeStartX;
    const dy = Math.abs(e.touches[0].clientY - edgeStartY);
    if (!edgeHoriz) {
      if (dy > 20 && dy > Math.abs(dx)) { edgeStartX = null; return; }
      if (dx < -14 && Math.abs(dx) > dy * 1.15) edgeHoriz = true;
    }
    if (edgeHoriz && dx < -40) {
      openEdgeDock();
      edgeStartX = null;
      edgeHoriz = false;
    }
  }, { passive: true });
  document.addEventListener("touchend", () => { edgeStartX = null; edgeHoriz = false; }, { passive: true });
  document.addEventListener("touchcancel", () => { edgeStartX = null; edgeHoriz = false; }, { passive: true });

  let pillStartX = null;
  pill.addEventListener("touchstart", (e) => {
    if (e.touches.length === 1) pillStartX = e.touches[0].clientX;
    const btn = e.target.closest(".edge-dock-btn");
    if (btn) {
      const idx = Number(btn.getAttribute("data-dock-idx"));
      const item = (window._edgeDockActions || [])[idx];
      if (item) {
        _edgeDockSuppressClick = false;
        clearTimeout(_edgeDockHoldTimer);
        _edgeDockHoldTimer = setTimeout(() => {
          _edgeDockSuppressClick = true;
          const r = btn.getBoundingClientRect();
          showEdgeDockTip(`${item.icon} ${item.label}`, r.top + r.height / 2);
        }, 240);
      }
    }
  }, { passive: true });
  pill.addEventListener("touchmove", (e) => {
    clearTimeout(_edgeDockHoldTimer);
    if (pillStartX !== null && e.touches[0].clientX - pillStartX > 28) {
      closeEdgeDock();
      pillStartX = null;
    }
  }, { passive: true });
  pill.addEventListener("touchend", () => {
    clearTimeout(_edgeDockHoldTimer);
    pillStartX = null;
  }, { passive: true });
  pill.addEventListener("click", (e) => {
    if (_edgeDockSuppressClick) { _edgeDockSuppressClick = false; return; }
    const btn = e.target.closest(".edge-dock-btn");
    if (!btn) return;
    const idx = Number(btn.getAttribute("data-dock-idx"));
    const item = (window._edgeDockActions || [])[idx];
    if (item && typeof item.act === "function") {
      closeEdgeDock();
      item.act();
    }
  });
}

Object.assign(window, {
  yuMod, yuSabitle, yuKonus, yuBastan, yuCizYeniden, yuUyku,
  openZamanCizgisi, closeZamanCizgisi, setOlayFilter,
  goHome, goBack, openApp, openTasksFromHome, openNutritionFromHome, openBodyFromHome, quickAddWaterFromHome, openQuickHubModal, closeQuickHubModal, nextZeynepLoveNote,
  // Akış
  akisKapakYap, akisMuhabirFoto, akisMuhabirYaz, akisMuhabirGonder, akisUydurma, akisZaman, akisUlke, akisKitapYazdir, akisKitapPaylas, akisIsYap, akisGit, akisDil, akisBirak, akisSure, akisPano, akisKonu, akisKonuEkle, akisKanal, akisKopyala, akisVideoDokun, akisYan, akisGecmis, akisSec, akisOku, akisTumu, akisSuz, akisDinleKart, akisTakip, akisIstek, akisSayiDinle, akisTahmin, akisTahminSonuc, akisDevam, akisDesteYeni, akisAt, akisSohbet, akisTavsan, akisIn, akisTavsanPaylas, akisDugum, akisGazete, akisGazeteNot,
  // Gebelik
  setGebelikTab, haftaDuzenle, haftaKaydet, toggleSupplementToday, addCustomSupplement, removeSupplement, toggleSymptomToday, askPregnancySafetyAI,
  addPregnancyAppointment, deletePregnancyAppointment, addDoctorQuestion, toggleDoctorQuestion, deleteDoctorQuestion,
  addKickTap, saveKickSession, resetKickSession, toggleContractionTimer, clearContractions,
  setBagCatFilter, toggleBagItem, addBagItem, deleteBagItem, addBabyName, toggleBabyNameLike, deleteBabyName, toggleGebelikUiFlag, copyDoctorSummary, setHomeFocusMode, toggleDynamicTheme,
  openSettings, closeSettings, saveSettings, selectProfile, runCloudDiagnostics,
  saveBottomTabsFromSettings, toggleHiddenModule, openGlobalSearch, closeGlobalSearch, runGlobalSearch, jumpFromSearch, openMatchModal, closeMatchModal, selectAppIcon, copyPairingCode, pastePairingCode, copyShortcutUrl,
  activateLockFromSettings, deactivateLockFromSettings, testLockNow,
  syncAllNow, exportBackup, importBackup, forceAppUpdate,
  triggerFaceIdUnlock, lockKeyPress, triggerToastUndo,
  // Spor & Beslenme
  setSporTab, startWorkoutSession, quickLogActivity, quickLogPregnancyActivity, startPregnancyRoutine, finishPregnancyRoutine, updateActiveSet,
  openKoc, closeKoc, kocHizli, kocSor, kocGit, kocPuan, kocKisalt, kocSureKapat, kocVakit, kocDegistir, kocSonraya, kocKucult, kocSes, kocDinlen,
  halSec, halAlarm, hareketSure, hareketOnay, hareketOynat, hareketGec, hareketGeri, hareketSes,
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
  setMikroGorunum, toggleMikroHepsi, secMikro, toggleTakviyeForm, mikroTakviyeAl, takviyeKaydet, takviyeEtiketOku,
  kcalAyarUygula, gebelikOncesiKaydet,
  setBarcodeGramsPreset, updateBarcodeGrams, confirmBarcodeMeal, handleNutritionLabelPhoto, scanBarcodeFromPhoto, toggleBarcodeTorch, updateBarcodeName, estimateBarcodeProductWithAI, mutfakPanel, mutfakPlanAyar, mutfakYemekAc, mutfakListeAc, mutfakMalzemeSec, planOlustur, planDegistir, planCikar, tarifGetir, yemekYendi, planListeyeEkle, dolapEksikEkle, dolapFotoEkle, dolapTemizle, dolapOner, dolapPlanaKoy, menuFoto, menuYendi, dolapAc, gunTurDegistir, gunAyarAc, setCesitAcik, togglePaylas, eseGonder, ogunKutusuAl, saveMealEdit, recalcMeal, copyYesterdayMeals, refreshNutritionCoach, askDytMia, askDytMiaQuick, clearDytMiaChat, adjustMealQty, adjustSleepForDate, setSleepCardOpen, renderAkis, loadAkisFeed, generateMoreAkisCards, setAkisFilter, toggleAkisSavedView, toggleAkisSaveCard, openAkisDetail, closeAkisDetail, shareAkisCard, dislikeAkisCard, scrollAkisNext, resetAkisTasteProfile, repairAkisCardImage, toggleAkisTopicBar, requestAkisTopic, clearAkisTopic, handleAkisCardTap, toggleAkisLikeCard, getAkisPanelOpacity, setAkisPanelOpacity, setAkisTopicTab, toggleAkisPinTopic, convertLinkOrTextToAkisCard, setAkisMode, toggleAkisLast6h, selectPinnedAkisTopic, dismissSharedAkisCard, openAkisShareSheet, closeAkisShareSheet, sendAkisCardToPartner, openAkisTransferSheet, closeAkisTransferSheet, transferAkisCardTo, askJarvisAboutAkisCard, openAkisGlossary, closeAkisGlossary, toggleAkisNightMode, addAkisMutedWord, removeAkisMutedWord, openJarvisWithCard, selectBobProject, createBobProject, deleteBobProject, toggleBobMemoryPanel, setBobDraftText, clearBobPhoto, handleBobPhotoSelect, toggleBobVoiceInput, speakBobMessage, addBobMaterialsToShopping, askBobQuick, sendBobMessage,
  addMeasurement, deleteMeasurement, selectAnalyticsExercise, applyOverloadWeight,
  triggerBodySyncShortcut, copyBackgroundScaleUrl, setBodyChartMetric, setBodyChartOverlay, setBodyChartRange, toggleBodyRollingAvg, toggleBodyMorningOnly, setBodyDayAggMode, generateBodyCoachBriefing, toggleBodyManualForm, setBodyMacroGoal, saveManualBodyLog, deleteBodyLog, handleZeppScreenshot, applyBodyMacrosToNutrition, setVucutDetay, sendSporCoachMessage, askSporCoachQuick, clearSporCoachChat,
  // Film
  setFilmTab, setFilmRecMode, setFilmRecMood, setFilmRecMaxMin, setFilmRecPlatform,
  toggleFilmHiddenGem, toggleFilmFilters, toggleFilmBlindMode, revealFilmBlindCard,
  setFilmListFilter, setFilmPlatformFilter, setFilmListQuery, setFilmListSort,
  toggleOwnedPlatform, openFilmTrailer, refreshAllMissingFilmMeta, clearFilmSearch,
  searchTMDB, searchTMDBPerson, addFilmManualEncoded, saveFilm, updateFilmRate,
  toggleFilmFavorite, setFilmStatus, toggleFilmStatus, removeFilm, sendFilmToPartner,
  respondFilmShare, runFilmQuickScenario, findSimilarFilms, getRecommendations,
  replaceFilmRec, setTrendingTab, loadTrendingAndVizyon, spinTonightWheel,
  startTonightDuel, pickDuelWinner, resetTonightPicker, refreshFilmMeta, stepTvProgress,
  setTasteMode, setTasteFilter, dismissCoupleMatchBanner, rateTasteCard, wantTasteCard,
  skipTasteCard, undoTasteCard, resetTasteSkipped,
  // Mekan
  setMekanTab, setPlaceStatusFilter, setPlaceFilterEncoded, fillPlaceFormWithGPS,
  addPlace, togglePlaceStatus, editPlace, removePlace, locateNearMeOnMap, showOnMap,
  setDiscoverRadius, setDiscoverCategory, setDiscoverMode, setDiscoverCenterGPS,
  setDiscoverCenterManual, runDiscoverSearch, addDiscoveredToWishlist,
  // Liste
  completeTaskFromHome, setListDate, setTaskRangeMode, shiftTaskPeriod, toggleTaskForDate, setListMode, setTaskFilter, selectTaskAssignee,
  toggleRoutineForm, quickAddFrequentItem, addSharedItem, cycleItemAisle,
  cycleTaskAssignee, toggleSharedItem, editSharedItem, deleteSharedItem,
  clearCompletedShopping, moveOverdueTasksToToday, moveBacklogToToday,
  addRoutineTask, deleteRoutineTask, onRoutineFreqChange, toggleSupermarketMode, shareShoppingWhatsApp,
  setKisiselSubTab, setKisiselNoteFilter, selectKisiselNoteTag, selectKisiselTaskTag,
  addPersonalNote, editPersonalNote, cyclePersonalNoteTag, deletePersonalNote, copyPersonalNotes,
  addPersonalTask, togglePersonalTask, editPersonalTask, deletePersonalTask, clearCompletedPersonalTasks,
  generatePersonalAiPlan, copyPersonalAiBox, clearPersonalAiBox,
  closeEdgeDock, openEdgeDock,
  // Müzik
  setMuzikTab, setMusicStyle, setMusicLang, setMusicEra, setMusicArc, setGymSubtype, setMusicCount, setMusicHours, setFavMoodFilter, toggleBlindMode, revealBlindTrack, runMusicQuickScenario, renameMusicPlaylist, copyMusicPlaylist,
  kayitIste, kayitYapistir, unutulanAc, kanalGonder, konserEkle,
  tadimAc, tadimDevam, tadimKapat, tadimCal, tadimKarar, tadimGeri, tadimSevilenCal, ozDuzeltAc, ozDuzelt,
  ruhPanel, ruhAnla, ruhOzelKaydet, ruhOzelDuzelt, ruhOzelSil, gecisAc, gecisAyarla, yolAc, yolCiz, yolKal, yolDur, yolCal, yolListe, yolRuhYap,
  hazirBaslat, hazirKur, hazirDegistir, ruhSec, ruhCevap, yenilikDegistir, havuzDoldur, djSoyle, djKuralSil, haftalikAc, ninniOner, ninniOneriEkle, ninniSil, ninniAktar, ninniyeEkle,
  secMuzik, muzikSarkiMenu, muzikListeMenu, sanatciOnerme, antrenmanMuzigi, sanatciAc, muzikEkranOku, muzikEkranSec, muzikEkranKapat, muzikEkranKaydet, eslesmeBaslat, eslesmeOy, setMusicNote, setManualSearchQuery, generateMusicRecommendations, extendMusicPlaylist, generateCoupleBlend, generateSimilarPlaylist, replaceMusicTrack, dislikeMusicTrack, restoreDislikedTrack, loadHistoryPlaylist, deleteHistoryPlaylist, saveCurrentPlaylist, saveHistoryPlaylist, loadSavedPlaylist, renameSavedPlaylist, deleteSavedPlaylist, exportSavedPlaylistToAppleMusic, toggleFavoriteTrack, toggleCoupleTrack, saveShareToFavorites, addShareToCouple, sendTrackToPartner, dismissMusicShare, searchManualTrack, clearManualSearch, addManualSearchResult, exportToAppleMusicShortcut, playTrackPreview, togglePlaylistPreview, stepPlaylistPreview, stopPlaylistPreview,
  // Seyahat
  setSeyahatTab, selectTrip, toggleNewTripForm, createTrip, deleteTrip,
  addTripBooking, deleteTripBooking, addItineraryItem, toggleItineraryItem, deleteItineraryItem,
  setPackingOwner, addPackingItem, applyPackingTemplate, generateSmartPackingList, applySmartPackingSuggestions, clearSmartPackingSuggestions, togglePackingItem, deletePackingItem,
  fetchLiveRates, updateFxAmountLive, updateFxCalc, swapFxCurrencies, sharePackingWhatsApp,
  // Ev & Araç
  setEvTab, setExpenseMonth, editCategoryBudget, handleBankCsvImport, handleBankScreenshotImport, handleReceiptPhotoImport, deleteExpenseItem, shareExpenseSummaryWhatsApp, addBill, toggleBillPaid, editBill, deleteBill, addVehicleItem, deleteVehicleItem,
  loadPriceWatchData, searchProductCandidates, clearRadarCandidates, toggleManualRadarForm, selectProductCandidate, addManualPriceWatch, editPriceWatchTarget, deletePriceWatch, loadSmartHomeData, resetDeviceCare, editDeviceCareCycle, triggerLiveSmartHomeFetch, sendSmartHomeCommand, saveSmartHomePat, clearSmartHomePat, renderSmartHomeView, openSmartHomeConfirmModal, closeSmartHomeConfirmModal, confirmSmartHomeAction, completeSmartHomeTask, selectPetZeroPortion, setSmartHomeTrendMetric, evSahneAc, evSahneAdim, evSahneCalistir, evOdaSec, evOdaAdi, evOdaSupur, testNtfyNotification, openErrorLogModal, closeErrorLogModal, setErrorLogFilter, toggleNtfyErrorsSetting, triggerTestErrorLog, clearSharedErrorLogs, copyErrorLogReport,
  // Etkinlik & Vizyon
  setEtkinlikTab, setEventFilter, addEvent, editEvent, deleteEvent, exportEventToICS,
  loadNowPlayingTR, setVizyonSearch, planCinemaFromMovie, saveVizyonToFilmList, transferCinemaEventToFilm, transferRestaurantEventToPlace, dismissEventTransfer, shareEventWhatsApp,
  addSpecialDay, editSpecialDayGift, deleteSpecialDay, addTimeCapsule, openTimeCapsule, deleteTimeCapsule,
  // Hava Durumu
  refreshWeather, useMyLocationWeather, searchWeatherCity,
  addWeatherLocationFromSearch, selectWeatherLocation, removeWeatherLocation,
  toggleWeatherModelCompare,
  // v6.0 Yeni Özellikler (İlaç, Bitki, e-Nabız, Merak, Turnuva, Fiş/Hesap, Nabız, Hazine, Ankara, Menü, Alıntı)
  setAnalitikSubTab, setVucutSubTab, setMenuTransCurrency, handleMenuTranslatorPhoto,
  setSmartHomeSubTab, setSmartHomeTrendMetric, evSahneAc, evSahneAdim, evSahneCalistir, evOdaSec, evOdaAdi, evOdaSupur, sendCatSummaryNtfy,
  setIkimizSubTab, setPulseScoreDraft, submitCouplePulse, toggleHuntCreateForm, createTreasureHunt, submitHuntStageAnswer, deleteTreasureHunt,
  loadAnkaraRadarData, addAnkaraRadarKeyword, removeAnkaraRadarKeyword, addAnkaraEventToAgenda,
  copyScannerResult, setCarkSubTab, startCoupleBracket, pickBracketChoice, resetCoupleBracket,
  updateBillSplitField, shareBillSplitWhatsApp, setBillWheelMode, addBillWheelPerson, removeBillWheelPerson, spinBillWheel,
  handleBookQuotePhoto, addBookQuoteManual, deleteBookQuote,
  setMedSymptomFilter, setMedSearchQuery, toggleMedAddForm, addMedicineManual, handleMedPhotoScan, editMedicineExpiry, deleteMedicine,
  togglePlantAddForm, addPlantManual, handleIdentifyPlantPhoto, handleLeafDoctorPhoto, logPlantAction, deletePlant,
  selectLabMarker, toggleLabManualForm, toggleLabTextImport, addLabTestManual, handleLabPhotoImport, handleLabTextImport, deleteLabTest,
  setCuriositySubView, setCuriosityTopic, stepCuriosityCard, loadMoreCuriosityCards, toggleCuriosityFavorite,
  // Kitaplık
  setKitapTab, setKitapFilter, setKitapSearch, toggleBookAddPanel, searchBooksOnline,
  addBookFromSearch, addBookManual, handleShelfPhotoSelect, toggleShelfCandidate, confirmShelfBooks,
  startBookIsbnCamera, stopBookIsbnCamera, lookupBookIsbn, openBookDetail, closeBookDetail,
  toggleBookOwned, setBookStatus, updateBookPage, rateBook, editBookLentTo, sendBookToPriceRadar,
  deleteBook, setBookAiTarget, setBookAiMode, generateBookRecommendations, addRecBookToWishlist,
  addRecBookToRadar, editBookGoal, refreshMissingBookCovers, editBookCoverUrl,
  // PS5 Radar
  loadPs5Deals, setPs5Tab, setPs5DealFilter, setPs5DealSearch, togglePs5HideAddOns,
  togglePs5IgnoredBox, togglePs5OwnedBox, markPs5DealOwned, ignorePs5Deal, unignorePs5Deal,
  bulkAddPs5Owned, setPs5RecGenre, setPs5RecPace,
  addPs5Game, addPs5GameFromDeal, editPs5Game, togglePs5Owned, deletePs5Game,
  addPs5Release, deletePs5Release, generatePs5Recommendations,
  // Hızlı Araçlar, AI Koç & Aylık Karne
  openToolsModal, closeToolsModal, setToolsTab, setWheelCat, addCustomActivity, spinActivityWheel, suggestAiWheelIdea, addQuickCard, copyQuickCard, deleteQuickCard,
  saveParkingPinGPS, clearParkingPin, setScannerMode, handleScannerPhoto, clearScannerPhoto, runSmartScanner,
  openCoachModal, closeCoachModal, clearCoachChat, sendCoachMessage,
  openMonthlyReportModal, closeMonthlyReportModal, setMonthlyReportOffset, shareMonthlyReportWhatsApp,
  // JARVIS AI
  renderJarvis, askJarvisQuick, setJarvisDraft, toggleJarvisAutoSpeak, clearJarvisChat, handleJarvisPhotoSelect, clearJarvisPhoto, confirmJarvisSmartHomeCmd,
  // AI Komuta & Haftalık Özet
  dunyaDegis, dunyaYedik, dunyaEkle, dunyaSil, dunyaTarif, dunyaListe, dunyaBuyut, dunyaSec,
  isimYeni, isimAc, isimBicem, isimSec, isimGeri, isimKarar, isimBilgi, oyunTelepati, oyunEmoji, oyunHarf, oyunHizBasla, oyunHizDokun, oyunHizYeter, oyunCizSec, oyunKalem, oyunCizGeri, oyunCizGonder, oyunCizTahmin, oyunYuru, oyunHarita, gizemSec, gizemEle, gizemJoker, gizemGordum, kilikBirak, kilikGor, evYaz, evGrubuKarti,
  mutfakEller, mutfakAdim, mutfakSayac, mutfakSayacSil, mutfakBitir, mutfakYarim, kocCanli, canliDevam, canliKucult,
  uyariyaGit, gunDurumuYaz, calintiYap, evPostaCevap, lazerAc, lazerKapat, lazerTekrar, nobetSec, nobetBasla, nobetUyut, nobetBitir, ziyaretci, bodrumDokun, bodrumKol, bodrumDisko, bodrumListeye, filmAc, filmOynat, sayiAc, kitapAc, kitapNotYaz, romanCevir, romanSonSec, romanPaylas, romanGonder, yarimYaz, evSula, evNotYaz, evMiknatis, cerceveBak, cerceveSil, cerceveEkle, jarvisYaptir, jarvisGonder, jarvisDinle, jarvisGeriAl, jarvisTekrar, jarvisPanel, jarvisNotEkle, jarvisNotDuzelt, jarvisNotSil, jarvisBrifingAyar, jarvisEvKapat, jarvisPencereAc, jarvisPencereKapat, jarvisUzmanAc, jarvisOnayla, jarvisVazgec, jarvisHedefSil, jarvisYetki, jarvisTakvimAl, jarvisTakvimSil, jarvisTakvimAd, jarvisSistemBak, jarvisKisiSil, jarvisAliskanlik, jarvisIstekKopyala, jarvisIstekSil, jarvisRandevuKaydet, jarvisRandevuSil, jarvisGunDegis, jarvisGunAc, jarvisDuzen, jarvisHuy, jarvisSurprizAdim, jarvisSurprizSil, klasikDegistir, kkCiz, bebekKapat, sahneIste, sahneListe, sahneTakvim, sahneMuzik, sahneSil, sahneBaslat, sahneKapat, pazarlikIstek, pazarlikBaslat, pazarlikTakvim, birlesimYap, gozAc, gozYaz, gozUstlen, kkEseYaz, kalpGonder, kkPanel, kkPanelKapat, kkTam, kkIsBitir, kkBugune, kkAc, kkKime, kkIsEkle, kkUrunEkle, kkAlindi, kkTakviye, kkFatura, kkYedim, kkSu, kkSpor, kkCal, canliAc, canliKapat, canliSessiz, canliKisik, canliYaz, canliKamera, canliUnut,
  jarvisMaceraAc, jarvisFisiltiAc, fisiltiAl, fisiltiBitir, jarvisYerEkle, jarvisGelecek, jarvisKarar, maceraBitti, maceraDegistir, maceraIste, yerAc, yerSil: (id) => { yerSil(id); renderJarvis(); }, jarvisPanodan, aksamAc, aksamKapat, aksamYeni, aksamOy, aksamPlanla, tarifListeye, tarifSil, postaCevapla, postaGoruldu, jarvisUyariAyar, jarvisHatirlatmaSil, jarvisRutinKaydet, jarvisRutinDuzelt, jarvisRutinSil,
  openWeeklySummaryModal, closeWeeklySummaryModal, generateWeeklySummary
});

initGestures();
initEdgeDock();
initKeyboardGuard();
initSecurityListeners();
applyAppIcon();
applyDynamicDayTheme();
setInterval(() => {
  applyDynamicDayTheme();
  if (document.visibilityState === "visible") initHomeWeatherSilent();
}, 15 * 60 * 1000);
trackPassiveSleepActivity();
loadPriceWatchData(false);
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
updateHome();
initHomeWeatherSilent();
if (typeof window.__flushBootQueue === "function") window.__flushBootQueue();
initFirebase().then(() => { loadSmartHomeData(false); return flushOlaylar(); }).catch(() => {});
verifyApiKeys();
loadPs5Deals(false);
handleShortcutDeepLink();
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
