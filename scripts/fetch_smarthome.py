#!/usr/bin/env python3
"""
ArslanLife 🏡 Akıllı Ev Bulut Köprüsü (0 TL • GitHub Actions + ntfy)
5 bağımsız cihaz modülü:
  1. Neakasa  (Kedi Kumu)         -> NEAKASA_EMAIL, NEAKASA_PASSWORD, [NEAKASA_REGION=eu]
  2. Petkit   (Kedi Su Pınarı)    -> PETKIT_EMAIL, PETKIT_PASSWORD, [PETKIT_REGION=TR]
  3. Roborock (Akıllı Süpürge)    -> ROBOROCK_EMAIL, ROBOROCK_USER_DATA_JSON (veya ROBOROCK_PASSWORD)
  4. Xiaomi   (Hava Temizleyici)  -> XIAOMI_EMAIL, XIAOMI_PASSWORD, [XIAOMI_COUNTRY=de]
  5. PetZero  (Kedi Mama / Tuya)  -> TUYA_ACCESS_ID, TUYA_ACCESS_SECRET, TUYA_DEVICE_ID, [TUYA_REGION=eu]

Her cihaz bağımsız çalışır: GitHub Secrets'ta hangisi tanımlıysa onu çeker,
eksik olanları sessizce "unconfigured" bırakır. Kritik durum değiştiğinde ntfy bildirimi atar.
Sonuç yalnız Firestore'a yazılır (ev_veri.py); günlüğe cihaz durumu yazılmaz, günlük herkese açıktır.
"""

import asyncio
import threading
import datetime
import json
import re
import os
import statistics

import bildirim
import ev_veri



def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def bildir(title, message, priority=4):
    bildirim.ortak(title, message, tur="ev", adres="?open=akilliev", oncelik=priority, etiket="house")


TR = datetime.timezone(datetime.timedelta(hours=3))
KEDI_GUN = 14


def kedi_ziyaretleri(kayitlar, isimler):
    """Kum kabı kayıtlarından günlük ziyaret sayısı ve gerçek tartım çıkarır (yalnız kedi ziyaretleri, tür 1)."""
    simdi = datetime.datetime.now(TR)
    z = []
    for k in kayitlar:
        try:
            if int(k.get("record_type") or 0) != 1:
                continue
            bas = float(k.get("start_time") or 0)
        except (TypeError, ValueError):
            continue
        if bas <= 0:
            continue
        kg = k.get("weight")
        kg = float(kg) if isinstance(kg, (int, float)) and 1 <= kg <= 15 else None
        z.append((datetime.datetime.fromtimestamp(bas / 1000 if bas > 1e11 else bas, tz=TR), kg, isimler.get(k.get("cat_id")) or ""))
    z.sort(key=lambda x: x[0])
    # Kedi tam girmeden yazılan kayıt eksik tartar; ziyaret ve kilo sayılmaz.
    olagan = statistics.median([kg for _, kg, _ in z if kg] or [0])
    z = [x for x in z if not x[1] or x[1] >= olagan * 0.75]
    gunler = {}
    taninan = any(ad for _, _, ad in z)
    for t, kg, ad in z:
        g = gunler.setdefault(t.strftime("%Y-%m-%d"), {"ziyaret": 0, "kilolar": []})
        g["ziyaret"] += 1
        if kg and (ad or not taninan):  # tanınmayan ikinci kedinin tartımı ilkininkine karışmasın
            g["kilolar"].append(kg)
    gunler = {g: {"ziyaret": v["ziyaret"], "kilo": round(statistics.median(v["kilolar"]), 2) if v["kilolar"] else None} for g, v in gunler.items()}

    def orta(degerler):
        return round(statistics.median(degerler), 2) if len(degerler) >= 3 else None

    uc_gun = simdi - datetime.timedelta(days=3)
    bugun = simdi.strftime("%Y-%m-%d")
    tam = [v["ziyaret"] for g, v in gunler.items() if g != bugun]
    son = [x for x in z if x[0].strftime("%Y-%m-%d") == bugun]
    return {
        "gunler": gunler,
        "bugun": gunler.get(bugun, {}).get("ziyaret", 0),
        "son": son[-1][0].strftime("%H:%M") if son else "",
        "son_an": z[-1][0].isoformat() if z else None,
        "son24": sum(1 for t, _, _ in z if t >= simdi - datetime.timedelta(hours=24)) if z else None,
        "ortalama": round(sum(tam) / len(tam), 1) if len(tam) >= 5 else None,
        "kilo": orta([kg for t, kg, _ in z if kg and t >= uc_gun]),
        "onceki_kilo": orta([kg for t, kg, _ in z if kg and t < uc_gun]),
        "kediler": {ad: orta([kg for t, kg, a in z if kg and a == ad and t >= uc_gun]) for ad in {a for _, _, a in z if a}},
    }


# 1) NEAKASA (Kedi Kumu)
async def fetch_neakasa():
    email = os.environ.get("NEAKASA_EMAIL", "").strip()
    password = os.environ.get("NEAKASA_PASSWORD", "").strip()
    region_str = (os.environ.get("NEAKASA_REGION", "eu").strip() or "eu").upper()
    if not email or not password:
        return {"connected": False, "status": "unconfigured", "summary": "Secret bekleniyor", "metrics": [], "alertText": ""}
    try:
        import dataclasses
        import enum
        import importlib

        sdk = None
        for mod_name in ("neakasa_litterbox_sdk", "neakasa"):
            try:
                sdk = importlib.import_module(mod_name)
                break
            except ImportError:
                continue
        if not sdk:
            return {"connected": False, "status": "warn", "summary": "neakasa SDK kurulu değil", "metrics": [], "alertText": ""}

        client_cls = getattr(sdk, "NeakasaClient", None) or getattr(sdk, "Client", None)
        if not client_cls:
            return {"connected": False, "status": "warn", "summary": "Neakasa istemci sınıfı bulunamadı", "metrics": [], "alertText": ""}

        region_arg = region_str.lower()
        region_cls = getattr(sdk, "Region", None)
        if region_cls is not None:
            resolved = getattr(region_cls, region_str, None)
            if resolved is None:
                alias_map = {"EU": ("EU", "EUROPE", "DE"), "US": ("US", "USA", "AMERICA"), "CN": ("CN", "CHINA")}
                for cand in alias_map.get(region_str, (region_str,)):
                    resolved = getattr(region_cls, cand, None)
                    if resolved is not None:
                        break
            if resolved is None:
                try:
                    for item in list(region_cls):
                        if region_str.lower() in str(getattr(item, "name", item)).lower():
                            resolved = item
                            break
                    if resolved is None:
                        resolved = list(region_cls)[0]
                except Exception:
                    pass
            if resolved is not None:
                region_arg = resolved

        async def _call_maybe(fn, *args):
            res = fn(*args)
            return await res if asyncio.iscoroutine(res) else res

        def _to_dict(obj):
            if obj is None:
                return {}
            if isinstance(obj, dict):
                return dict(obj)
            if dataclasses.is_dataclass(obj) and not isinstance(obj, type):
                return {f.name: getattr(obj, f.name, None) for f in dataclasses.fields(obj)}
            if hasattr(obj, "model_dump"):
                return obj.model_dump()
            if hasattr(obj, "__slots__"):
                out = {}
                for sl in obj.__slots__:
                    if isinstance(sl, str) and not sl.startswith("_") and hasattr(obj, sl):
                        out[sl] = getattr(obj, sl)
                if out:
                    return out
            if hasattr(obj, "__dict__"):
                return {k: v for k, v in obj.__dict__.items() if not k.startswith("_")}
            return {}

        def _clean_val(v):
            if isinstance(v, enum.Enum):
                return v.name if hasattr(v, "name") else v.value
            return v

        async def _query(client):
            if hasattr(client, "login") and not getattr(client, "is_authenticated", False):
                await _call_maybe(client.login)

            devices = []
            for mname in ("list_devices", "get_devices", "get_device_list"):
                if hasattr(client, mname):
                    devices = await _call_maybe(getattr(client, mname))
                    break
            if not devices:
                return None, None, [], []

            d = devices[0] if isinstance(devices, list) else next(iter(devices.values()))
            d_dict = _to_dict(d)
            dev_name = (
                d_dict.get("device_name")
                or getattr(d, "device_name", None)
                or d_dict.get("name")
                or d_dict.get("iot_id")
                or d
            )

            status_obj = None
            if hasattr(client, "get_status"):
                try:
                    status_obj = await _call_maybe(client.get_status, dev_name)
                except Exception as se:
                    print(f"Neakasa status warning: {type(se).__name__}")

            cats = []
            for cname in ("list_cats", "get_cats"):
                if hasattr(client, cname):
                    try:
                        cats = await _call_maybe(getattr(client, cname), dev_name) or []
                    except Exception as ce:
                        print(f"Neakasa cats warning: {type(ce).__name__}")
                    break

            records = []
            if hasattr(client, "get_toilet_records"):
                try:
                    simdi = datetime.datetime.now(TR)
                    bas = (simdi - datetime.timedelta(days=KEDI_GUN)).replace(hour=0, minute=0, second=0, microsecond=0)
                    records = await _call_maybe(client.get_toilet_records, dev_name, int(bas.timestamp()), int(simdi.timestamp())) or []
                except Exception as re_err:
                    print(f"Neakasa records warning: {type(re_err).__name__}")

            return d, status_obj, cats, records

        client = client_cls(email=email, password=password, region=region_arg)
        if hasattr(client, "__aenter__"):
            async with client as c:
                d, status_obj, cats, records = await _query(c)
        else:
            d, status_obj, cats, records = await _query(client)

        if d is None:
            return {"connected": True, "status": "ok", "summary": "Cihaz listesi boş", "metrics": [], "alertText": ""}

        raw_d = {k: _clean_val(v) for k, v in _to_dict(d).items()}
        raw_s = {k: _clean_val(v) for k, v in _to_dict(status_obj).items()}
        raw = {**raw_d, **raw_s}
        for k, v in list(raw.items()):
            sub = _to_dict(v)
            if sub:
                for sk, sv in sub.items():
                    raw.setdefault(sk, _clean_val(sv))

        cat_dicts = [_to_dict(c) for c in (cats or [])]
        def _pick(*keys):
            for k in keys:
                if k in raw and raw[k] is not None:
                    return raw[k]
            return None

        bin_val = _pick("bucket_full", "bin_full", "is_bin_full", "bin_full_wait_reset", "binFull", "waste_full", "trash_full", "room_full")
        bin_full = bool(bin_val) if not isinstance(bin_val, str) else bin_val.lower() in ("true", "1", "full", "yes")
        needs_cleaning = bool(_pick("needs_cleaning"))
        cat_present = bool(_pick("cat_present"))

        sand_pct = _pick("sand_percent", "sand_level_percent", "litter_level_percent", "litter_percent", "sand_level", "litter_level")
        sand_state = _pick("sand_level_state", "litter_level_state", "sand_state")
        visits = _pick("visits_today", "today_visits", "toilet_count", "today_toilet_count", "clean_count", "use_times")
        ziyaret = kedi_ziyaretleri([_to_dict(r) for r in records], {c.get("id"): str(c.get("name") or "").strip() for c in cat_dicts})
        rec_weight = ziyaret["kilo"]
        last_visit_str = ziyaret["son"]
        if ziyaret["gunler"]:
            visits = ziyaret["bugun"]
        for c in cat_dicts:
            olculen = ziyaret["kediler"].get(str(c.get("name") or "").strip())
            if olculen:
                c["weight"] = olculen

        # Cat weights from list_cats(), records, or status
        cat_metrics = []
        for c in cat_dicts[:3]:
            cname = c.get("name") or c.get("cat_name") or "Kedi"
            cw = c.get("weight") or c.get("weight_kg") or c.get("latest_weight")
            if isinstance(cw, (int, float)) and cw > 0:
                if cw > 25:
                    cw = round(cw / 1000.0, 2)
                cat_metrics.append(f"{cname}: {cw} kg")
        if not cat_metrics:
            w = rec_weight or _pick("cat_weight", "last_weight", "weight_kg", "weight")
            if isinstance(w, (int, float)) and w > 0:
                if w > 25:
                    w = round(w / 1000.0, 2)
                cat_metrics.append(f"Kilo: {w} kg")

        dev_label = _pick("nick_name", "product_name", "device_name") or "Neakasa M1"
        op_raw = str(_pick("operating_state", "work_status", "work_state", "device_status", "state") or "").upper()
        op_tr = {
            "IDLE": "Beklemede",
            "CLEANING": "Temizliyor",
            "LEVELING": "Düzleştiriyor",
            "DUMPING": "Boşaltıyor",
            "PAUSED": "Duraklatıldı",
            "ERROR": "Hata",
            "FAULT": "Arıza",
        }.get(op_raw, op_raw.title() if op_raw and op_raw not in ("0", "NONE") else "")

        metrics = [f"Çöp: {'DOLU!' if bin_full else 'Normal'}"]
        if sand_pct is not None:
            sand_lbl = f"%{sand_pct}" if isinstance(sand_pct, (int, float)) else str(sand_pct)
            metrics.append(f"Kum: {sand_lbl}")
        elif sand_state is not None:
            metrics.append(f"Kum: {sand_state}")
        if op_tr:
            metrics.append(f"Durum: {op_tr}")
        if cat_present:
            metrics.append("🐱 Kedi içeride")
        if needs_cleaning:
            metrics.append("🧹 Temizlik bekliyor")
        if visits is not None:
            vis_lbl = f"Bugün: {visits} kez" + (f" (son {last_visit_str})" if last_visit_str else "")
            metrics.append(vis_lbl)
        metrics.extend(cat_metrics)
        if _pick("cleaning_enabled") is not None:
            metrics.append(f"Oto Temizlik: {'Açık' if _pick('cleaning_enabled') else 'Kapalı'}")
        if _pick("auto_level") is not None:
            metrics.append(f"Oto Düzleştirme: {'Açık' if _pick('auto_level') else 'Kapalı'}")


        sand_low = (isinstance(sand_pct, (int, float)) and sand_pct <= 25) or (isinstance(sand_state, str) and "low" in sand_state.lower())
        status_code = "alert" if bin_full else ("warn" if sand_low else "ok")
        summary = (
            f"{dev_label}: Çöp haznesi doldu!"
            if bin_full
            else (f"{dev_label}: Kum seviyesi azaldı" if sand_low else f"{dev_label} aktif ve normal")
        )
        alert_text = "🐱 Neakasa çöp haznesi doldu!" if bin_full else ("🐱 Neakasa kum seviyesi azaldı!" if sand_low else "")

        cats_map = {}
        cat_w = None
        if cat_dicts:
            for cc in cat_dicts:
                cname = str(cc.get("name") or cc.get("nick") or "").strip() or "Kedi"
                cw = cc.get("weight") or cc.get("weight_kg") or cc.get("latest_weight")
                if isinstance(cw, (int, float)) and cw > 0:
                    w_val = round(cw / 1000.0, 2) if cw > 25 else round(float(cw), 2)
                    cats_map[cname] = w_val
                    if cat_w is None:
                        cat_w = w_val
                elif cname:
                    cats_map.setdefault(cname, None)
        if cat_w is None and rec_weight:
            cat_w = rec_weight
        return {
            "connected": True,
            "status": status_code,
            "summary": summary,
            "metrics": metrics,
            "alertText": alert_text,
            "_gunler": ziyaret["gunler"],
            "_telemetry": {
                "sand_percent": sand_pct if isinstance(sand_pct, (int, float)) else None,
                "bucket_full": bool(bin_full),
                "needs_cleaning": bool(needs_cleaning),
                "visits_today": int(visits) if isinstance(visits, (int, float)) else None,
                "cat_weight_kg": cat_w,
                "visits_24h": ziyaret["son24"],
                "visits_avg": ziyaret["ortalama"],
                "weight_before": ziyaret["onceki_kilo"],
                "weight_now": rec_weight,
                "last_visit": ziyaret["son_an"],
                "cats": {k: v for k, v in cats_map.items() if v is not None} if cats_map else None,
                "state": op_raw or None,
            },
        }
    except Exception as e:
        print(f"Neakasa error: {type(e).__name__}")
        return {"connected": False, "status": "warn", "summary": f"Bağlantı hatası: {type(e).__name__}", "metrics": [], "alertText": ""}


# 2) PETKIT (Kedi Su Pınarı)
async def fetch_petkit():
    email = os.environ.get("PETKIT_EMAIL", "").strip()
    password = os.environ.get("PETKIT_PASSWORD", "").strip()
    region = os.environ.get("PETKIT_REGION", "TR").strip() or "TR"
    if not email or not password:
        return {"connected": False, "status": "unconfigured", "summary": "Secret bekleniyor", "metrics": [], "alertText": ""}
    try:
        import aiohttp
        from pypetkitapi.client import PetKitClient

        async with aiohttp.ClientSession() as session:
            client = PetKitClient(
                username=email,
                password=password,
                region=region,
                timezone="Europe/Istanbul",
                session=session,
            )
            await client.get_devices_data()
            entities = list((client.petkit_entities or {}).values())
            if not entities:
                return {"connected": True, "status": "ok", "summary": "Hesapta cihaz bulunamadı", "metrics": [], "alertText": ""}

            # Prefer Water Fountain entity if multiple devices exist
            fountain = next((e for e in entities if "water" in type(e).__name__.lower() or "fountain" in type(e).__name__.lower()), entities[0])
            f_raw = {}
            if hasattr(fountain, "model_dump"):
                f_raw = fountain.model_dump()
            elif hasattr(fountain, "__dict__"):
                f_raw = dict(fountain.__dict__)
            # Flatten ALL nested dicts (e.g. electricity, status, state, settings)
            flat = dict(f_raw)
            for k1, v1 in f_raw.items():
                if isinstance(v1, dict):
                    for k2, v2 in v1.items():
                        flat.setdefault(k2, v2)
                        if isinstance(v2, dict):
                            for k3, v3 in v2.items():
                                flat.setdefault(k3, v3)

            lack_water = bool(flat.get("lack_warning") or flat.get("water_lack") or flat.get("lack_warning_state"))
            breakdown = bool(flat.get("breakdown_warning") or flat.get("error_code"))
            low_bat_flag = bool(flat.get("low_battery"))
            filter_pct = flat.get("filter_percent")
            filter_days = flat.get("filter_expected_days") or flat.get("filter_left_days")
            if isinstance(filter_days, (int, float)) and filter_days <= 0:
                filter_days = None
            power = flat.get("power_status", 1)
            mode_val = flat.get("mode")
            mode_tr = {1: "Sürekli", 2: "Aralıklı", 3: "Pil Modu"}.get(mode_val, "")

            drink_times = flat.get("today_drink_times") or flat.get("drink_times") or flat.get("today_use_times") or flat.get("drink_count")
            if drink_times is None:
                recs = f_raw.get("device_records") or getattr(fountain, "device_records", None)
                if isinstance(recs, list) and recs:
                    drink_times = len(recs)

            battery = None
            for bk in ("battery_percent", "battery_indication", "electric", "battery", "battery_power", "power_percent"):
                bv = flat.get(bk)
                if isinstance(bv, (int, float)) and 0 <= bv <= 100:
                    battery = int(bv)
                    break

            metrics = [f"Su: {'AZALDI!' if lack_water else 'Normal'}"]
            if battery is not None:
                metrics.append(f"🔋 Şarj: %{battery}")
            elif low_bat_flag:
                metrics.append("🔋 Şarj: Düşük!")
            if filter_pct is not None and filter_pct >= 0:
                f_lbl = f"Filtre: %{filter_pct}" + (f" ({int(filter_days)}g)" if filter_days else "")
                metrics.append(f_lbl)
            if mode_tr:
                metrics.append(f"Mod: {mode_tr}")
            if drink_times is not None and int(drink_times) >= 0:
                metrics.append(f"Bugün: {int(drink_times)} içim")
            metrics.append(f"Durum: {'Açık' if power else 'Kapalı'}")
            elec_st = flat.get("electric_status")
            if elec_st is not None:
                metrics.append(f"Güç: {'Şarjda' if elec_st else 'Pilde'}")
            pump_sec = flat.get("today_pump_run_time")
            pump_min = int(round(pump_sec / 60.0)) if isinstance(pump_sec, (int, float)) and pump_sec > 0 else None
            avg_drink_sec = None
            recs = f_raw.get("device_records") or getattr(fountain, "device_records", None)
            if isinstance(recs, list) and recs:
                stays = []
                for rr in recs:
                    rd = rr.model_dump() if hasattr(rr, "model_dump") else (dict(rr.__dict__) if hasattr(rr, "__dict__") else (rr if isinstance(rr, dict) else {}))
                    st_v = rd.get("stay_time") or rd.get("stayTime") or rd.get("duration")
                    if isinstance(st_v, (int, float)) and st_v > 0:
                        stays.append(st_v)
                if stays:
                    avg_drink_sec = int(round(sum(stays) / len(stays)))
                    metrics.append(f"Ort. İçim: {avg_drink_sec // 60}dk {avg_drink_sec % 60}sn" if avg_drink_sec >= 60 else f"Ort. İçim: {avg_drink_sec}sn")
            if breakdown:
                metrics.append("⚠️ Pompa/Arıza")

            low_filter = filter_pct is not None and 0 <= int(filter_pct) <= 15
            low_battery = low_bat_flag or (battery is not None and battery <= 20)
            status = "alert" if (lack_water or breakdown or (battery is not None and battery <= 10)) else ("warn" if (low_filter or low_battery) else "ok")
            alert_parts = []
            if lack_water:
                alert_parts.append("💧 Petkit su pınarı suyu azaldı!")
            if breakdown:
                alert_parts.append("⚠️ Petkit pompa/arıza uyarısı!")
            if low_battery:
                alert_parts.append(f"🔋 Petkit şarjı %{battery} kaldı!")
            if low_filter:
                alert_parts.append(f"💧 Petkit su filtresi %{filter_pct} kaldı")
            alert_text = " | ".join(alert_parts)
            return {
                "connected": True,
                "status": status,
                "summary": alert_text or "Su seviyesi ve filtre iyi",
                "metrics": metrics,
                "alertText": alert_text,
                "_telemetry": {
                    "battery_percent": battery,
                    "filter_percent": int(filter_pct) if isinstance(filter_pct, (int, float)) and filter_pct >= 0 else None,
                    "drinks_today": int(drink_times) if isinstance(drink_times, (int, float)) and drink_times >= 0 else None,
                    "avg_drink_sec": avg_drink_sec,
                    "pump_run_min": pump_min,
                    "lack_water": bool(lack_water),
                    "charging": bool(elec_st) if elec_st is not None else None,
                    "mode": mode_val,
                },
            }
    except Exception as e:
        print(f"Petkit error: {type(e).__name__}")
        return {"connected": False, "status": "warn", "summary": f"Bağlantı hatası: {type(e).__name__}", "metrics": [], "alertText": ""}


# 3) ROBOROCK (Akıllı Süpürge)
async def fetch_roborock():
    email = os.environ.get("ROBOROCK_EMAIL", "").strip()
    user_data_raw = os.environ.get("ROBOROCK_USER_DATA_JSON", "").strip()
    password = os.environ.get("ROBOROCK_PASSWORD", "").strip()
    if not email or (not user_data_raw and not password):
        return {"connected": False, "status": "unconfigured", "summary": "Secret bekleniyor", "metrics": [], "alertText": ""}
    try:
        import dataclasses
        from roborock.web_api import RoborockApiClient

        UserData = None
        for mod_name in ("roborock.data", "roborock.containers"):
            try:
                m = __import__(mod_name, fromlist=["UserData"])
                UserData = getattr(m, "UserData", None)
                if UserData is not None:
                    break
            except ImportError:
                continue

        api = RoborockApiClient(username=email)
        if user_data_raw and UserData is not None:
            user_data = UserData.from_dict(json.loads(user_data_raw))
        else:
            user_data = await api.pass_login(password)

        # Try modern v3/v4 DeviceManager first for live battery & state
        try:
            from roborock.devices.device_manager import UserParams, create_device_manager
            user_params = UserParams(username=email, user_data=user_data)
            dm = await asyncio.wait_for(create_device_manager(user_params), timeout=20)
            try:
                devices = await dm.get_devices()
                if devices:
                    dev = devices[0]
                    name = getattr(dev, "name", "Roborock")
                    metrics = []
                    status_dict = {}
                    cons_dict = {}
                    v1 = getattr(dev, "v1_properties", None)
                    if v1 and getattr(v1, "status", None):
                        try:
                            st = v1.status
                            await asyncio.wait_for(st.refresh(), timeout=12)
                            status_dict = dataclasses.asdict(st) if dataclasses.is_dataclass(st) else getattr(st, "__dict__", {})
                        except Exception as se:
                            print(f"Roborock live status warning: {type(se).__name__}")
                    if v1 and getattr(v1, "consumables", None):
                        try:
                            cs = v1.consumables
                            await asyncio.wait_for(cs.refresh(), timeout=10)
                            cons_dict = dataclasses.asdict(cs) if dataclasses.is_dataclass(cs) else getattr(cs, "__dict__", {})
                        except Exception as ce:
                            print(f"Roborock consumables warning: {type(ce).__name__}")

                    odalar = []
                    if v1 and getattr(v1, "rooms", None):
                        try:
                            await asyncio.wait_for(v1.rooms.refresh(), timeout=12)
                            odalar = [{"id": int(o.segment_id), "ad": str(getattr(o, "raw_name", None) or "")} for o in (v1.rooms.rooms or [])]
                        except Exception as oe:
                            print(f"Roborock rooms warning: {type(oe).__name__}")

                    bat = status_dict.get("battery")
                    raw_err = status_dict.get("error_code")
                    err_val = int(raw_err.value) if hasattr(raw_err, "value") else (int(raw_err) if isinstance(raw_err, (int, float)) else 0)
                    raw_state = status_dict.get("state")
                    state_num = int(raw_state.value) if hasattr(raw_state, "value") else (int(raw_state) if isinstance(raw_state, (int, float)) else None)
                    state_tr_map = {
                        2: "Beklemede",
                        3: "Hazır",
                        5: "🧹 Süpürüyor",
                        6: "🏠 İstasyona Dönüyor",
                        7: "Manuel Mod",
                        8: "⚡ Şarjda",
                        9: "Şarj Hatası",
                        10: "⏸️ Duraklatıldı",
                        11: "Bölge Temizliği",
                        12: "⚠️ Hata",
                        14: "Güncelleniyor",
                        15: "İstasyona Yanaşıyor",
                        17: "Oda Temizliği",
                        18: "Alan Temizliği",
                        22: "Toz Boşaltıyor",
                        23: "Paspas Yıkıyor",
                    }
                    state_label = state_tr_map.get(state_num, str(getattr(raw_state, "name", raw_state or "Hazır")).replace("_", " ").title())

                    if bat is not None:
                        metrics.append(f"🔋 Şarj: %{bat}")
                    metrics.append(f"Durum: {state_label}")

                    clean_area = status_dict.get("clean_area")
                    clean_time = status_dict.get("clean_time")
                    if isinstance(clean_area, (int, float)) and clean_area > 0:
                        m2 = round(clean_area / 1_000_000.0, 1)
                        mins = int(round((clean_time or 0) / 60.0))
                        metrics.append(f"🧹 Son: {m2} m² ({mins} dk)" if mins > 0 else f"🧹 Son: {m2} m²")

                    # Consumables percentages (filter 150h, main brush 300h, side brush 200h, sensor 30h)
                    low_cons = []
                    def _cons_pct(work_sec, total_hrs):
                        if not isinstance(work_sec, (int, float)) or work_sec < 0:
                            return None
                        return max(0, min(100, int(round((1.0 - work_sec / (total_hrs * 3600.0)) * 100))))

                    f_pct = _cons_pct(cons_dict.get("filter_work_time"), 150)
                    mb_pct = _cons_pct(cons_dict.get("main_brush_work_time"), 300)
                    sb_pct = _cons_pct(cons_dict.get("side_brush_work_time"), 200)
                    sn_pct = _cons_pct(cons_dict.get("sensor_dirty_time"), 30)
                    if f_pct is not None:
                        metrics.append(f"Filtre: %{f_pct}")
                        if f_pct <= 10: low_cons.append(f"Filtre %{f_pct}")
                    if mb_pct is not None:
                        metrics.append(f"Ana Fırça: %{mb_pct}")
                        if mb_pct <= 10: low_cons.append(f"Ana Fırça %{mb_pct}")
                    if sb_pct is not None:
                        metrics.append(f"Yan Fırça: %{sb_pct}")
                        if sb_pct <= 10: low_cons.append(f"Yan Fırça %{sb_pct}")
                    if sn_pct is not None:
                        metrics.append(f"Sensör: %{sn_pct}")

                    fan_map = {101: "Sessiz", 102: "Dengeli", 103: "Turbo", 104: "Max", 105: "Kapalı", 108: "Max+"}
                    fp = status_dict.get("fan_power")
                    if fp in fan_map:
                        metrics.append(f"Emiş: {fan_map[fp]}")
                    mop_map = {200: "Kapalı", 201: "Düşük", 202: "Orta", 203: "Yüksek", 204: "Özel"}
                    wbm = status_dict.get("water_box_mode")
                    if wbm in mop_map:
                        metrics.append(f"Paspas Suyu: {mop_map[wbm]}")
                    if status_dict.get("water_box_carriage_status") is not None:
                        metrics.append(f"Paspas Pedi: {'Takılı' if status_dict.get('water_box_carriage_status') else 'Yok'}")
                    if status_dict.get("water_box_status") is not None:
                        metrics.append(f"Su Tankı: {'Takılı' if status_dict.get('water_box_status') else 'Yok'}")
                    if isinstance(status_dict.get("avoid_count"), (int, float)) and status_dict.get("avoid_count") > 0:
                        metrics.append(f"Engel Kaçınma: {int(status_dict.get('avoid_count'))}")


                    water_low = bool(status_dict.get("water_shortage_status"))
                    if water_low:
                        metrics.append("💧 Su haznesi boş!")
                    if err_val:
                        metrics.append(f"⚠️ Hata: {err_val}")

                    has_err = bool(err_val)
                    has_warn = water_low or bool(low_cons)
                    alert_parts = []
                    if has_err: alert_parts.append(f"🤖 {name} hata verdi (kod {err_val})!")
                    if water_low: alert_parts.append(f"💧 {name} su haznesi boş!")
                    if low_cons: alert_parts.append(f"🧹 {name} bakım: {', '.join(low_cons)}")
                    return {
                        "connected": True,
                        "status": "alert" if has_err else ("warn" if has_warn else "ok"),
                        "summary": f"{name}: Hata kodu {err_val}" if has_err else (f"{name} • {state_label}"),
                        "metrics": metrics,
                        "alertText": " | ".join(alert_parts),
                        "odalar": odalar,
                        "_telemetry": {
                            "battery": int(bat) if isinstance(bat, (int, float)) else None,
                            "state_code": state_num,
                            "clean_area_m2": round(clean_area / 1_000_000.0, 2) if isinstance(clean_area, (int, float)) and clean_area > 0 else None,
                            "clean_time_min": int(round((clean_time or 0) / 60.0)) if isinstance(clean_time, (int, float)) and clean_time > 0 else None,
                            "filter_pct": f_pct,
                            "main_brush_pct": mb_pct,
                            "side_brush_pct": sb_pct,
                            "sensor_pct": sn_pct,
                            "avoid_count": int(status_dict.get("avoid_count")) if isinstance(status_dict.get("avoid_count"), (int, float)) else None,
                        },
                    }
            finally:
                try:
                    await dm.close()
                except Exception:
                    pass
        except Exception as dm_err:
            print(f"Roborock DeviceManager fallback: {type(dm_err).__name__}")

        # Fallback to cloud home_data (works even without MQTT)
        home_data = None
        for hfn in ("get_home_data_v3", "get_home_data_v2", "get_home_data"):
            if hasattr(api, hfn):
                try:
                    home_data = await getattr(api, hfn)(user_data)
                    if home_data:
                        break
                except Exception:
                    continue
        devs = (getattr(home_data, "devices", None) or []) + (getattr(home_data, "received_devices", None) or [])
        if not devs:
            return {"connected": True, "status": "ok", "summary": "Roborock cihazı bulunamadı", "metrics": [], "alertText": ""}
        d = devs[0]
        online = bool(getattr(d, "online", True))
        name = getattr(d, "name", "Roborock")
        metrics = [f"Cihaz: {name}", f"Bağlantı: {'Çevrimiçi' if online else 'Çevrimdışı'}"]
        return {
            "connected": True,
            "status": "ok" if online else "warn",
            "summary": f"{name} hazır" if online else f"{name} çevrimdışı görünüyor",
            "metrics": metrics,
            "alertText": "" if online else f"🤖 {name} çevrimdışı!",
        }
    except Exception as e:
        print(f"Roborock error: {type(e).__name__}")
        return {"connected": False, "status": "warn", "summary": f"Bağlantı hatası: {type(e).__name__}", "metrics": [], "alertText": ""}


# 4) XIAOMI (Hava Temizleyici)
def fetch_xiaomi():
    session_raw = os.environ.get("XIAOMI_SESSION_JSON", "").strip()
    email = os.environ.get("XIAOMI_EMAIL", "").strip()
    password = os.environ.get("XIAOMI_PASSWORD", "").strip()
    country = os.environ.get("XIAOMI_COUNTRY", "de").strip() or "de"
    if not session_raw and (not email or not password):
        return {"connected": False, "status": "unconfigured", "summary": "Secret bekleniyor", "metrics": [], "alertText": ""}
    try:
        from micloud import MiCloud
        import requests
        # micloud isteklere süre sınırı koymaz; cevap gelmeyince bütün tarama asılı kalıyordu.
        if not getattr(requests.Session.request, "_sureli", False):
            asil = requests.Session.request

            def sureli(self, method, url, **kw):
                if kw.get("timeout") is None:
                    kw["timeout"] = 12
                return asil(self, method, url, **kw)

            sureli._sureli = True
            requests.Session.request = sureli

        print(f"Xiaomi auth mode: {'XIAOMI_SESSION_JSON' if session_raw else 'EMAIL/PASSWORD'} (country={country})")
        mc = MiCloud(email or "user", password or "pass")
        if session_raw:
            sess = json.loads(session_raw)
            mc.user_id = str(sess.get("user_id") or sess.get("userId") or "")
            mc.cuser_id = str(sess.get("cuser_id") or sess.get("cUserId") or mc.user_id)
            mc.ssecurity = str(sess.get("ssecurity") or "")
            mc.service_token = str(sess.get("service_token") or sess.get("serviceToken") or "")
            if sess.get("country"):
                country = str(sess.get("country")).strip() or country
            if not mc.user_id or not mc.ssecurity or not mc.service_token:
                return {"connected": False, "status": "warn", "summary": "XIAOMI_SESSION_JSON eksik alan içeriyor", "metrics": [], "alertText": ""}
            if hasattr(mc, "_init_session"):
                mc._init_session()
        else:
            if not mc.login():
                return {"connected": False, "status": "warn", "summary": "Xiaomi giriş reddedildi (XIAOMI_SESSION_JSON kullan)", "metrics": [], "alertText": ""}

        regions_to_try = []
        for r_code in (country, "de", "cn", "sg", "ru", "us", "i2"):
            if r_code and r_code not in regions_to_try:
                regions_to_try.append(r_code)
        devices = []
        for r_code in regions_to_try:
            try:
                found = mc.get_devices(country=r_code) or []
                if found:
                    devices = found
                    country = r_code
                    break
            except Exception as re_err:
                print(f"Xiaomi region {r_code} check warning: {type(re_err).__name__}")
        purifier = next(
            (d for d in devices if any(k in str(d.get("model", "")).lower() for k in ("airpurifier", "airp", "zhimi.air", "xiaomi.air"))),
            devices[0] if devices else None,
        )
        if not purifier:
            return {"connected": True, "status": "warn", "summary": "Xiaomi cihazı hiçbir bölgede bulunamadı", "metrics": [], "alertText": ""}

        online = bool(purifier.get("isOnline", True))
        name = purifier.get("name") or "Xiaomi Hava Temizleyici"
        did = str(purifier.get("did") or "")
        extra = purifier.get("extra") or {}

        model_l = str(purifier.get("model") or "").lower()
        is_cpa4 = "cpa4" in model_l
        pm25 = extra.get("aqi")
        filter_life = None
        filter_hours = None
        filter_days = None
        mode_label = None
        fault_code = None
        motor_rpm = None
        brightness_lbl = None
        buzzer_on = None
        child_lock = None
        humidity = None
        temp = None
        power_on = None

        # Query all meaningful MiOT cloud properties (exact spec for xiaomi.airp.cpa4 + general fallback)
        if did and (hasattr(mc, "request_country") or hasattr(mc, "request")):
            try:
                req_params = {
                    "params": [
                        {"did": did, "siid": 2, "piid": 1},  # power
                        {"did": did, "siid": 2, "piid": 2},  # fault
                        {"did": did, "siid": 2, "piid": 4},  # mode (cpa4: 0=Auto, 1=Sleep, 2=Manual)
                        {"did": did, "siid": 3, "piid": 4},  # cpa4: pm2.5 | others: humidity
                        {"did": did, "siid": 3, "piid": 6},  # others: pm2.5
                        {"did": did, "siid": 3, "piid": 7},  # others: temp
                        {"did": did, "siid": 4, "piid": 1},  # filter life %
                        {"did": did, "siid": 4, "piid": 3},  # cpa4: filter used hours | others: filter %
                        {"did": did, "siid": 4, "piid": 4},  # cpa4: filter left days
                        {"did": did, "siid": 6, "piid": 1},  # alarm / buzzer
                        {"did": did, "siid": 7, "piid": 2},  # screen brightness (0=Off, 1=Dim, 2=On)
                        {"did": did, "siid": 8, "piid": 1},  # physical child lock
                        {"did": did, "siid": 9, "piid": 1},  # motor speed rpm
                    ]
                }
                payload = {"data": json.dumps(req_params)}
                if hasattr(mc, "request_country"):
                    raw_resp = mc.request_country("/miotspec/prop/get", country, payload)
                else:
                    api_host = "api.io.mi.com" if country == "cn" else f"{country}.api.io.mi.com"
                    raw_resp = mc.request(f"https://{api_host}/app/miotspec/prop/get", payload)
                if isinstance(raw_resp, (bytes, str)):
                    raw_resp = json.loads(raw_resp)
                res_list = (raw_resp or {}).get("result") or []
                for r in res_list:
                    if not isinstance(r, dict) or r.get("code") != 0:
                        continue
                    si, pi, val = r.get("siid"), r.get("piid"), r.get("value")
                    if si == 2 and pi == 1 and isinstance(val, bool):
                        power_on = val
                    elif si == 2 and pi == 2 and isinstance(val, int):
                        fault_code = val
                    elif si == 2 and pi == 4 and is_cpa4 and isinstance(val, int):
                        mode_label = {0: "Otomatik", 1: "Uyku", 2: "Manuel"}.get(val)
                    elif si == 3 and pi == 4 and isinstance(val, (int, float)):
                        if is_cpa4:
                            pm25 = int(val)
                        elif 0 <= val <= 100:
                            humidity = int(val)
                    elif si == 3 and pi == 6 and not is_cpa4 and isinstance(val, (int, float)):
                        pm25 = int(val)
                    elif si == 3 and pi == 7 and not is_cpa4 and isinstance(val, (int, float)) and -10 <= val <= 60:
                        temp = round(float(val), 1)
                    elif si == 4 and pi == 1 and isinstance(val, (int, float)) and 0 <= val <= 100:
                        filter_life = int(val)
                    elif si == 4 and pi == 3 and isinstance(val, (int, float)):
                        if is_cpa4:
                            filter_hours = int(val)
                        elif 0 <= val <= 100 and filter_life is None:
                            filter_life = int(val)
                    elif si == 4 and pi == 4 and is_cpa4 and isinstance(val, (int, float)) and 0 <= val <= 1000:
                        filter_days = int(val)
                    elif si == 6 and pi == 1 and isinstance(val, bool):
                        buzzer_on = val
                    elif si == 7 and pi == 2 and isinstance(val, int):
                        brightness_lbl = {0: "Kapalı", 1: "Kısık", 2: "Açık"}.get(val)
                    elif si == 8 and pi == 1 and isinstance(val, bool):
                        child_lock = val
                    elif si == 9 and pi == 1 and isinstance(val, (int, float)):
                        motor_rpm = int(val)
            except Exception as pe:
                print(f"Xiaomi MiOT props warning: {type(pe).__name__}")

        metrics = [f"Durum: {'Açık' if power_on else ('Kapalı' if power_on is False else ('Çevrimiçi' if online else 'Çevrimdışı'))}"]
        if mode_label:
            metrics.append(f"Mod: {mode_label}")
        if pm25 is not None:
            aqi_tr = "Çok İyi" if pm25 <= 15 else ("İyi" if pm25 <= 35 else ("Orta" if pm25 <= 75 else "Kötü"))
            metrics.append(f"PM2.5: {pm25} µg/m³ ({aqi_tr})")
        if filter_life is not None:
            metrics.append(f"HEPA Filtre: %{filter_life}" + (f" ({filter_days}g)" if filter_days is not None else ""))

        if fault_code is not None and fault_code != 0:
            fault_tr = {2: "Motor Hatası", 3: "Sensör Hatası"}.get(fault_code, f"Kod {fault_code}")
            metrics.append(f"⚠️ Arıza: {fault_tr}")
        if temp is not None:
            metrics.append(f"Sıcaklık: {temp}°C")
        if humidity is not None:
            metrics.append(f"Nem: %{humidity}")

        bad_air = isinstance(pm25, (int, float)) and pm25 >= 75
        low_filter = isinstance(filter_life, (int, float)) and filter_life <= 10
        status = "alert" if bad_air else ("warn" if (not online or low_filter) else "ok")
        alert_parts = []
        if bad_air: alert_parts.append(f"🌬️ Hava kalitesi düşük (PM2.5: {pm25})!")
        if low_filter: alert_parts.append(f"🌬️ Xiaomi HEPA filtre %{filter_life} kaldı!")
        if not online: alert_parts.append(f"🌬️ {name} çevrimdışı!")
        return {
            "connected": True,
            "status": status,
            "summary": " | ".join(alert_parts) if alert_parts else f"{name} normal çalışıyor",
            "metrics": metrics,
            "alertText": " | ".join(alert_parts),
            "_telemetry": {
                "online": bool(online),
                "power_on": power_on,
                "mode": mode_label,
                "pm25": int(pm25) if isinstance(pm25, (int, float)) else None,
                "filter_pct": filter_life,
                "filter_days": filter_days,
                "filter_hours": filter_hours,
                "motor_rpm": motor_rpm,
            },
        }
    except Exception as e:
        print(f"Xiaomi error: {type(e).__name__}")
        return {"connected": False, "status": "warn", "summary": f"Bağlantı hatası: {type(e).__name__}", "metrics": [], "alertText": ""}


# 5) PETZERO (Kedi Mama Aleti — Tuya / Smart Life Cloud)
def fetch_petzero():
    access_id = os.environ.get("TUYA_ACCESS_ID", "").strip()
    access_secret = os.environ.get("TUYA_ACCESS_SECRET", "").strip()
    device_id = os.environ.get("TUYA_DEVICE_ID", "").strip()
    region = os.environ.get("TUYA_REGION", "eu").strip() or "eu"
    if not access_id or not access_secret or not device_id:
        return {"connected": False, "status": "unconfigured", "summary": "Secret bekleniyor", "metrics": [], "alertText": ""}
    try:
        import tinytuya

        c = tinytuya.Cloud(apiRegion=region, apiKey=access_id, apiSecret=access_secret, apiDeviceID=device_id)
        res = c.getstatus(device_id) or {}
        items = res.get("result") or []
        kv = {str(x.get("code", "")).lower(): x.get("value") for x in items if isinstance(x, dict)}
        # Also probe Tuya v2.0 shadow properties (camera feeders often expose food/portion DPs here)
        try:
            sh = c.cloudrequest(f"/v2.0/cloud/thing/{device_id}/shadow/properties") or {}
            sh_props = ((sh.get("result") or {}).get("properties")) or []
            if sh_props:
                sh_kv = {str(p.get("code", "")).lower(): p.get("value") for p in sh_props if isinstance(p, dict)}
                for sk, sv in sh_kv.items():
                    if sk not in kv and sv is not None and sv != "":
                        kv[sk] = sv
        except Exception as sh_e:
            print(f"PetZero/Tuya v2 shadow probe note: {type(sh_e).__name__}")
        fault = kv.get("fault", 0)
        storage_st = str(kv.get("food_storage_status") or "").strip().lower()
        blocked = bool(kv.get("feed_block_status") or kv.get("feed_stuck_status"))
        low_states = ("less", "low", "empty", "shortage", "lack", "insufficient", "none", "zero", "abnormal", "alarm", "warn", "warning", "0")
        ok_states = ("full", "normal", "enough", "sufficient", "abundant", "ok", "high")
        food_low = bool(
            kv.get("food_shortage")
            or kv.get("grain_shortage")
            or blocked
            or storage_st in low_states
            or (storage_st and storage_st not in ok_states)
            or (isinstance(fault, int) and fault > 0)
        )
        battery = kv.get("battery_percentage")
        bat_st = str(kv.get("battery_status") or "").lower()
        storage_map = {
            "full": "Dolu",
            "enough": "Dolu",
            "sufficient": "Normal",
            "abundant": "Dolu",
            "normal": "Normal",
            "ok": "Normal",
            "less": "AZALDI / BOŞ!",
            "low": "AZALDI!",
            "empty": "BOŞ!",
            "shortage": "AZALDI / BOŞ!",
            "lack": "AZALDI / BOŞ!",
        }
        storage_tr = storage_map.get(storage_st, ("AZALDI / HATA!" if food_low else (storage_st.title() if storage_st else "Sensör Bilinmiyor")))
        metrics = [f"Mama Haznesi: {storage_tr}"]
        if blocked:
            metrics.append("⚠️ Tıkanma/Sıkışma!")
        if battery is not None:
            metrics.append(f"🔋 Pil: %{battery}")
        elif bat_st:
            bat_tr = {"high": "Yüksek", "medium": "Orta", "mid": "Orta", "low": "Düşük!"}.get(bat_st, bat_st.title())
            metrics.append(f"🔋 Pil: {bat_tr}")
        fr = kv.get("feed_report")
        if isinstance(fr, (int, float)) and fr >= 0:
            metrics.append(f"Son Porsiyon: {fr}")
        tuya_labels = {
            "feed_state": "Besleme Durumu",
            "manual_feed": "Manuel Porsiyon",
            "food_weight": "Mama Ağırlığı",
            "charge_state": "Şarj Durumu",
            "power_mode": "Güç Modu",
            "desiccant_left_days": "Nem Alıcı (gün)",
            "desiccant_reset": "Nem Alıcı Sıfırlama",
            "child_lock": "Çocuk Kilidi",
            "slow_feed": "Yavaş Besleme",
            "light": "Gösterge Işığı",
            "indicator_light": "Gösterge Işığı",
            "sound": "Ses",
            "voice_times": "Sesli Çağrı",
            "factory_reset": None,
            "meal_plan": None,
            "fault": None,
            "food_shortage": None,
            "grain_shortage": None,
            "battery_percentage": None,
            "battery_status": None,
            "food_storage_status": None,
            "feed_block_status": None,
            "feed_stuck_status": None,
            "feed_report": None,
            "feed_publish": None,
            "control": None,
            "realtime_data": None,
            "history_data": None,
            "schedule": None,
            "feed_voice_record": None,
            "backup_logs": None,
            "device_restart": None,
            "movement_detect_pic": None,
            "motion_timer_setting": None,
            "motion_timer_switch": None,
            "basic_indicator": None,
            "basic_osd": None,
            "basic_private": None,
            "basic_nightvision": None,
            "basic_device_volume": None,
            "motion_switch": None,
            "motion_sensitivity": None,
            "manual_feed_report": None,
            "auto_feed_report": None,
            "weight": None,
        }
        fw = kv.get("food_weight")
        if isinstance(fw, (int, float)) and fw > 0:
            metrics.append(f"Mama Ağırlığı: {int(fw)}g" if fw >= 10 else f"Porsiyon: {int(fw)}")
        mfr = kv.get("manual_feed_report")
        if isinstance(mfr, (int, float)) and mfr > 0:
            metrics.append(f"Manuel: {int(mfr)} porsiyon")
        afr = kv.get("auto_feed_report")
        if isinstance(afr, (int, float)) and afr > 0:
            metrics.append(f"Otomatik: {int(afr)} porsiyon")
        return {
            "connected": True,
            "status": "alert" if food_low else "ok",
            "summary": ("Mama sıkışması / tıkanma var!" if blocked else "Mama haznesi boş / azaldı!") if food_low else "Mama haznesi normal",
            "metrics": metrics,
            "alertText": ("🍽️ PetZero mama tıkanması!" if blocked else "🍽️ PetZero mama haznesi boşaldı! Hemen mama ekle.") if food_low else "",
            "_telemetry": {
                "food_low": bool(food_low),
                "battery_pct": battery if isinstance(battery, (int, float)) else None,
                "feed_report": kv.get("feed_report"),
                "motion_switch": kv.get("motion_switch"),
                "volume": kv.get("basic_device_volume"),
                "dp_count": len(kv),
            },
        }
    except Exception as e:
        print(f"PetZero/Tuya error: {type(e).__name__}")
        return {"connected": False, "status": "warn", "summary": f"Bağlantı hatası: {type(e).__name__}", "metrics": [], "alertText": ""}




KAYIT_SINIRI = 800  # bir Firestore belgesi en çok 1 MB


def gecmis_oku():
    """Ham ölçümler ve günlük özetler. Depoda daha yeni eski dosya varsa (taşınma anı) onunla birleşir."""
    snaps = ev_veri.oku("evkayit").get("snapshots") or []
    daily = ev_veri.oku("evgecmis").get("daily") or {}
    eski = ev_veri.depodan("evgecmis")
    var_ = {x.get("ts") for x in snaps}
    snaps = sorted(snaps + [x for x in eski.get("snapshots") or [] if x.get("ts") not in var_], key=lambda x: str(x.get("ts")))
    for g, v in (eski.get("daily") or {}).items():
        if int(v.get("runs", 0)) > int((daily.get(g) or {}).get("runs", -1)):
            daily[g] = v
    return {"snapshots": snaps, "daily": daily}


def ayni_kalan(snaps, cihaz):
    """Cihazın ölçümleri son kaç zamandır birebir aynı? İlk aynı ölçümün saati, veri yoksa None."""
    son, ilk = None, None
    for x in reversed(snaps):
        o = x.get(cihaz)
        if not o:
            continue
        if son is None:
            son = o
        elif o != son:
            break
        ilk = x.get("ts")
    return ilk


def donukluk_isle(devices, snaps, simdi):
    """Pınar yalnız Bluetooth'la konuşur; PetKit uygulaması açılmadıkça bulut hep aynı değeri verir.
    Bir günden uzun süre hiçbir ölçüm değişmediyse değerler bugüne ait sayılmaz."""
    d = devices.get("petkit") or {}
    ilk = ayni_kalan(snaps, "petkit") if d.get("connected") else None
    if not ilk or simdi - datetime.datetime.fromisoformat(ilk) < datetime.timedelta(hours=24):
        return
    d["donuk"] = ilk
    if not d.get("alertText"):
        d["summary"] = "Pınar yeni bilgi göndermiyor"


def update_history_log(devices, now_tr_iso, today_str):
    """Ham ölçümü ve günlük özeti Firestore'a ekler."""
    hist = gecmis_oku()

    snap = {"ts": now_tr_iso, "date": today_str}
    for k, d in devices.items():
        tel = d.get("_telemetry")
        if isinstance(tel, dict):
            snap[k] = {tk: tv for tk, tv in tel.items() if tv is not None}
    hist["snapshots"].append(snap)
    hist["snapshots"] = hist["snapshots"][-KAYIT_SINIRI:]

    day = hist["daily"].get(today_str) or {"runs": 0}
    day["runs"] = int(day.get("runs", 0)) + 1

    nk = snap.get("neakasa") or {}
    if nk:
        nd = day.get("neakasa") or {}
        sp = nk.get("sand_percent")
        if isinstance(sp, (int, float)):
            nd["sandMin"] = min(sp, nd["sandMin"]) if "sandMin" in nd else sp
            nd["sandMax"] = max(sp, nd["sandMax"]) if "sandMax" in nd else sp
            nd["sandLast"] = sp
        vt = nk.get("visits_today")
        if isinstance(vt, (int, float)):
            nd["visitsMax"] = max(int(vt), int(nd.get("visitsMax", 0)))
        cw = nk.get("cat_weight_kg")
        if isinstance(cw, (int, float)):
            nd["weightLast"] = cw
        cats_tel = nk.get("cats")
        if isinstance(cats_tel, dict) and cats_tel:
            dcats = nd.get("cats") or {}
            for cname, cval in cats_tel.items():
                if isinstance(cval, (int, float)):
                    dcats[str(cname)] = cval
            if dcats:
                nd["cats"] = dcats
        if nk.get("bucket_full"):
            nd["bucketFullCount"] = int(nd.get("bucketFullCount", 0)) + 1
        day["neakasa"] = nd

    pk = snap.get("petkit") or {}
    if pk:
        pd = day.get("petkit") or {}
        bp = pk.get("battery_percent")
        if isinstance(bp, (int, float)):
            pd["batteryMin"] = min(bp, pd["batteryMin"]) if "batteryMin" in pd else bp
            pd["batteryMax"] = max(bp, pd["batteryMax"]) if "batteryMax" in pd else bp
            pd["batteryLast"] = bp
        fp = pk.get("filter_percent")
        if isinstance(fp, (int, float)):
            pd["filterLast"] = fp
        dt = pk.get("drinks_today")
        if isinstance(dt, (int, float)):
            pd["drinksMax"] = max(int(dt), int(pd.get("drinksMax", 0)))
        ads = pk.get("avg_drink_sec")
        if isinstance(ads, (int, float)):
            pd["avgDrinkSec"] = int(ads)
        pm = pk.get("pump_run_min")
        if isinstance(pm, (int, float)):
            pd["pumpMinMax"] = max(int(pm), int(pd.get("pumpMinMax", 0)))
        day["petkit"] = pd

    rr = snap.get("roborock") or {}
    if rr:
        rd = day.get("roborock") or {}
        if isinstance(rr.get("battery"), (int, float)):
            rd["batteryMin"] = min(rr["battery"], rd["batteryMin"]) if "batteryMin" in rd else rr["battery"]
            rd["batteryLast"] = rr["battery"]
        if isinstance(rr.get("clean_area_m2"), (int, float)):
            rd["cleanAreaM2Last"] = rr["clean_area_m2"]
        if isinstance(rr.get("clean_time_min"), (int, float)):
            rd["cleanTimeMinLast"] = rr["clean_time_min"]
        for ck in ("filter_pct", "main_brush_pct", "side_brush_pct", "sensor_pct"):
            if isinstance(rr.get(ck), (int, float)):
                rd[ck] = rr[ck]
        day["roborock"] = rd

    xi = snap.get("xiaomi") or {}
    if xi:
        xd = day.get("xiaomi") or {}
        pm = xi.get("pm25")
        if isinstance(pm, (int, float)):
            cnt = int(xd.get("pm25Samples", 0))
            tot = float(xd.get("pm25Sum", 0.0)) + pm
            xd["pm25Samples"] = cnt + 1
            xd["pm25Sum"] = round(tot, 2)
            xd["pm25Avg"] = round(tot / (cnt + 1), 1)
            xd["pm25Max"] = max(pm, xd["pm25Max"]) if "pm25Max" in xd else pm
            xd["pm25Min"] = min(pm, xd["pm25Min"]) if "pm25Min" in xd else pm
        if isinstance(xi.get("filter_pct"), (int, float)):
            xd["filterPct"] = xi["filter_pct"]
        if isinstance(xi.get("filter_days"), (int, float)):
            xd["filterDays"] = xi["filter_days"]
        day["xiaomi"] = xd

    pz = snap.get("petzero") or {}
    if pz:
        pzd = day.get("petzero") or {}
        pzd["samples"] = int(pzd.get("samples", 0)) + 1
        if pz.get("food_low"):
            pzd["foodLowCount"] = int(pzd.get("foodLowCount", 0)) + 1
        if pz.get("feed_report") is not None:
            pzd["feedReportLast"] = pz["feed_report"]
        day["petzero"] = pzd

    hist["daily"][today_str] = day
    for g, v in ((devices.get("neakasa") or {}).get("_gunler") or {}).items():
        nd = hist["daily"].setdefault(g, {"runs": 0}).setdefault("neakasa", {})
        nd["visitsMax"] = v["ziyaret"]
        if v["kilo"]:
            nd["weightLast"] = v["kilo"]
    if len(hist["daily"]) > 365:
        for old_k in sorted(hist["daily"].keys())[:-365]:
            del hist["daily"][old_k]

    donukluk_isle(devices, hist["snapshots"], datetime.datetime.fromisoformat(now_tr_iso))
    ev_veri.yaz("evkayit", {"updatedAt": now_tr_iso, "snapshots": hist["snapshots"]})
    ev_veri.yaz("evgecmis", {"updatedAt": now_tr_iso, "daily": hist["daily"]})

    days_sorted = sorted(hist["daily"].keys())
    return {
        "totalSnapshots": len(hist["snapshots"]),
        "totalDays": len(days_sorted),
        "firstDate": days_sorted[0] if days_sorted else today_str,
        "lastDate": days_sorted[-1] if days_sorted else today_str,
    }


# Bir cihazın bulutu cevap vermezse diğerlerinin verisi kaybolmaz: süresi dolan cihaz son bilinen hâliyle kalır.
CIHAZ_SINIRI = 80


def ayri_is(fn):
    """Bekleten (senkron) sorguyu ayrı iş parçacığında yürütür; takılı kalan parçacık çıkışı engellemez."""
    loop = asyncio.get_running_loop()
    fut = loop.create_future()

    def bitir(sonuc):
        if not fut.done():
            fut.set_result(sonuc)

    def calis():
        try:
            sonuc = fn()
        except Exception as e:
            sonuc = {"connected": False, "status": "warn", "summary": f"Bağlantı hatası: {type(e).__name__}", "metrics": [], "alertText": ""}
        try:
            loop.call_soon_threadsafe(bitir, sonuc)
        except RuntimeError:
            pass

    threading.Thread(target=calis, daemon=True).start()
    return fut


async def sinirli(ad, is_, onceki):
    try:
        d = await asyncio.wait_for(is_, timeout=CIHAZ_SINIRI)
    except asyncio.TimeoutError:
        print(f"{ad}: {CIHAZ_SINIRI} saniyede cevap vermedi, son bilinen durum korunuyor")
        d = {"connected": False, "status": "warn", "summary": "Zamanında cevap vermedi", "metrics": [], "alertText": ""}
    if d.get("connected"):
        return ad, {**d, "olculdu": now_iso()}
    eski = onceki.get(ad) or {}
    # Cevap gelmezse son bilinen hâl, ölçüldüğü saatle birlikte kalır; uygulama "eski" diye gösterir.
    return ad, ({**eski, "eski": True} if eski.get("connected") and d.get("status") != "unconfigured" else d)


BEKLEME = datetime.timedelta(hours=6)


def uyari_imzasi(metin):
    """Uyarının türü: içindeki değişen sayılar (PM2.5, pil yüzdesi, ziyaret sayısı) aynı uyarıyı yeni yapmaz.
    Hata kodu ayrı arızadır, o sayı korunur."""
    return re.sub(r"(?<!kod )(?<![\d.,])\d+(?:[.,]\d+)?", "#", metin)


def yeni_haberler(uyarilar, onceki, son_haber, simdi):
    """(gönderilecek satırlar, güncel son gönderim saatleri). Aynı tür sürüyorsa ya da 6 saat içinde gittiyse susar."""
    surenler = {uyari_imzasi(m) for m in onceki.values()}
    son = {k: v for k, v in (son_haber or {}).items() if simdi - datetime.datetime.fromisoformat(v) < BEKLEME}
    satirlar = []
    for metin in uyarilar.values():
        imza = uyari_imzasi(metin)
        if imza not in surenler and imza not in son:
            satirlar.append(metin)
            son[imza] = simdi.isoformat()
    # "Pınar: X" kedi satırı, X zaten gidiyorsa ikinci kez yazılmaz.
    return [s for s in satirlar if not any(s != d and s.endswith(": " + d) for d in satirlar)], son


async def main():
    prev = ev_veri.oku("evdurum") or ev_veri.depodan("evdurum")
    prev_alerts = prev.get("lastAlerts") or {}

    prev_devices = prev.get("devices") or {}
    results = await asyncio.gather(
        sinirli("neakasa", fetch_neakasa(), prev_devices),
        sinirli("petkit", fetch_petkit(), prev_devices),
        sinirli("roborock", fetch_roborock(), prev_devices),
        sinirli("xiaomi", ayri_is(fetch_xiaomi), prev_devices),
        sinirli("petzero", ayri_is(fetch_petzero), prev_devices),
    )
    devices = dict(results)

    new_alerts = {}
    for k, d in devices.items():
        at = (d.get("alertText") or "").strip()
        if at:
            new_alerts[k] = at

    # Build 14-day rolling catHistory (Neakasa visits/weight + Petkit water + PetZero food)
    cat_history = list(prev.get("catHistory") or [])
    today_str = datetime.datetime.now(TR).strftime("%Y-%m-%d")
    nk = devices.get("neakasa") or {}
    pk = devices.get("petkit") or {}
    pz = devices.get("petzero") or {}

    def _extract_num(metrics, pattern):
        for m in (metrics or []):
            mm = re.search(pattern, str(m), re.IGNORECASE)
            if mm:
                try:
                    return float(mm.group(1).replace(",", "."))
                except Exception:
                    pass
        return None

    visits_today = _extract_num(nk.get("metrics"), r"(\d+(?:[.,]\d+)?)\s*(?:kez|ziyaret|kullanım)")
    weight_today = _extract_num(nk.get("metrics"), r"(\d+(?:[.,]\d+)?)\s*kg")
    water_issue = pk.get("status") in ("warn", "alert")
    food_issue = pz.get("status") in ("warn", "alert")

    if nk.get("connected") or pk.get("connected") or pz.get("connected"):
        entry = {
            "date": today_str,
            "visits": visits_today,
            "weightKg": weight_today,
            "waterAlert": bool(water_issue),
            "foodAlert": bool(food_issue),
        }
        cat_history = [h for h in cat_history if h.get("date") != today_str]
        cat_history.append(entry)
        cat_history = cat_history[-14:]
        for h in cat_history:
            g = (nk.get("_gunler") or {}).get(h.get("date"))
            if g:
                h["visits"] = g["ziyaret"]
                h["weightKg"] = g["kilo"] or h.get("weightKg")

    # Unified Cat Anomaly Analysis (14-day baseline)
    cat_anomalies = []
    kt = nk.get("_telemetry") or {}
    v24, vort = kt.get("visits_24h"), kt.get("visits_avg")
    if v24 is not None and vort and abs(v24 - vort) >= 2 and abs(v24 - vort) / vort >= 0.40:
        cat_anomalies.append(f"🐾 Kedi son 24 saatte {v24} kez tuvalete gitti, olağan günü {vort:.0f} kez")
    w_yeni, w_eski = kt.get("weight_now"), kt.get("weight_before")
    if w_yeni and w_eski and abs(w_yeni - w_eski) >= 0.35:
        cat_anomalies.append(f"⚖️ Kedinin kilosu {w_eski:.1f} kg'dan {w_yeni:.1f} kg'a geldi ({w_yeni - w_eski:+.1f} kg)")
    if water_issue and pk.get("alertText"):
        cat_anomalies.append(f"💧 Petkit Su Pınarı: {pk.get('alertText')}")
    if food_issue and pz.get("alertText"):
        cat_anomalies.append(f"🍖 PetZero Mama: {pz.get('alertText')}")

    for idx, ca in enumerate(cat_anomalies):
        new_alerts[f"cat_anom_{idx}"] = ca

    notify_lines, son_haber = yeni_haberler(new_alerts, prev_alerts, prev.get("sonHaber"), datetime.datetime.now(datetime.timezone.utc))
    if notify_lines:
        bildir(
            title="🏡 ArslanLife Akıllı Ev & Kedi Uyarısı",
            message="\n".join(notify_lines),
            priority=4,
        )

    now_tr = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=3)))
    history_stats = update_history_log(devices, now_tr.isoformat(), now_tr.strftime("%Y-%m-%d"))
    clean_devices = {k: {**{dk: dv for dk, dv in d.items() if not dk.startswith("_")}, **({"olcum": d["_telemetry"]} if d.get("_telemetry") else {})} for k, d in devices.items()}
    out = {
        "updatedAt": now_iso(),
        "devices": clean_devices,
        "catHistory": cat_history,
        "catAnomalies": cat_anomalies,
        "lastAlerts": new_alerts,
        "sonHaber": son_haber,
        "historyStats": history_stats,
    }
    ev_veri.yaz("evdurum", out)
    print(f"Tarama kaydedildi, {sum(1 for d in devices.values() if d.get('connected') and not d.get('eski'))}/5 cihaz cevap verdi")


if __name__ == "__main__":
    asyncio.run(main())