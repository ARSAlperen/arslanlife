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
"""

import asyncio
import datetime
import json
import re
import os
import urllib.request

OUTPUT_PATH = os.path.join("data", "smarthome.json")
NTFY_TOPIC = os.environ.get("NTFY_TOPIC", "").strip()


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def send_ntfy(title: str, message: str, priority: int = 4, tags=None):
    if not NTFY_TOPIC:
        return
    try:
        payload = {
            "topic": NTFY_TOPIC.replace("https://ntfy.sh/", "").strip("/"),
            "title": title[:120],
            "message": message[:600],
            "priority": priority,
            "tags": tags or ["house", "warning"],
        }
        req = urllib.request.Request(
            "https://ntfy.sh/",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=12) as resp:
            print(f"ntfy sent ({resp.status}): {title}")
    except Exception as e:
        print(f"ntfy warning: {e}")


# 1) NEAKASA (Kedi Kumu)
async def fetch_neakasa():
    email = os.environ.get("NEAKASA_EMAIL", "").strip()
    password = os.environ.get("NEAKASA_PASSWORD", "").strip()
    region_str = (os.environ.get("NEAKASA_REGION", "eu").strip() or "eu").upper()
    if not email or not password:
        return {"connected": False, "status": "unconfigured", "summary": "Secret bekleniyor", "metrics": [], "alertText": ""}
    try:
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

        # Resolve Region enum if SDK provides Region (fixes 'str' object has no attribute 'login_url')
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

        async def _query(client):
            if hasattr(client, "login") and not getattr(client, "is_authenticated", False):
                res = client.login()
                if asyncio.iscoroutine(res):
                    await res
            devices = client.get_devices() if hasattr(client, "get_devices") else []
            if asyncio.iscoroutine(devices):
                devices = await devices
            if not devices:
                return None, None
            d = devices[0] if isinstance(devices, list) else next(iter(devices.values()))
            status_obj = None
            if hasattr(client, "get_status"):
                dev_id = d.get("id") or d.get("device_id") or d.get("iot_id") if isinstance(d, dict) else (getattr(d, "id", None) or getattr(d, "device_id", None) or getattr(d, "iot_id", None) or d)
                try:
                    st = client.get_status(dev_id)
                    status_obj = await st if asyncio.iscoroutine(st) else st
                except TypeError:
                    st = client.get_status(d)
                    status_obj = await st if asyncio.iscoroutine(st) else st
                except Exception as se:
                    print(f"Neakasa status warning: {se}")
            return d, status_obj

        client = client_cls(email=email, password=password, region=region_arg)
        if hasattr(client, "__aenter__"):
            async with client as c:
                d, status_obj = await _query(c)
        else:
            d, status_obj = await _query(client)

        if d is None:
            return {"connected": True, "status": "ok", "summary": "Cihaz listesi boş", "metrics": [], "alertText": ""}

        def _to_dict(obj):
            if obj is None:
                return {}
            if isinstance(obj, dict):
                return obj
            if hasattr(obj, "model_dump"):
                return obj.model_dump()
            if hasattr(obj, "__dict__"):
                return dict(obj.__dict__)
            return {}

        raw = {**_to_dict(d), **_to_dict(status_obj)}
        bin_full = bool(raw.get("bin_full") or raw.get("binFull") or raw.get("waste_full") or raw.get("trash_full"))
        sand = raw.get("sand_level") or raw.get("sandLevel") or raw.get("litter_level") or raw.get("sand_percent")
        visits = raw.get("visits_today") or raw.get("today_visits") or raw.get("toilet_count")
        weight = raw.get("cat_weight") or raw.get("last_weight") or raw.get("weight_kg")
        metrics = [f"Çöp: {'DOLU!' if bin_full else 'Normal'}"]
        if sand is not None:
            metrics.append(f"Kum: {sand}")
        if visits is not None:
            metrics.append(f"Bugün: {visits} kez")
        if weight is not None:
            metrics.append(f"Kilo: {weight} kg")
        return {
            "connected": True,
            "status": "alert" if bin_full else "ok",
            "summary": "Çöp haznesi doldu, boşaltılmalı!" if bin_full else "Kedi kumu normal çalışıyor",
            "metrics": metrics,
            "alertText": "🐱 Neakasa çöp haznesi doldu!" if bin_full else "",
        }
    except Exception as e:
        print(f"Neakasa error: {e}")
        return {"connected": False, "status": "warn", "summary": f"Bağlantı hatası: {str(e)[:80]}", "metrics": [], "alertText": ""}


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
            lack_water = bool(getattr(fountain, "lack_warning", False) or getattr(fountain, "water_lack", False))
            filter_pct = getattr(fountain, "filter_percent", None)
            power = getattr(fountain, "power_status", 1)
            metrics = [f"Su: {'AZALDI!' if lack_water else 'Normal'}"]
            if filter_pct is not None:
                metrics.append(f"Filtre: %{filter_pct}")
            metrics.append(f"Durum: {'Açık' if power else 'Kapalı'}")

            low_filter = filter_pct is not None and int(filter_pct) <= 15
            status = "alert" if lack_water else ("warn" if low_filter else "ok")
            alert_text = "💧 Petkit su pınarı suyu azaldı!" if lack_water else (f"💧 Petkit su filtresi %{filter_pct} kaldı" if low_filter else "")
            return {
                "connected": True,
                "status": status,
                "summary": alert_text or "Su seviyesi ve filtre iyi",
                "metrics": metrics,
                "alertText": alert_text,
            }
    except Exception as e:
        print(f"Petkit error: {e}")
        return {"connected": False, "status": "warn", "summary": f"Bağlantı hatası: {str(e)[:80]}", "metrics": [], "alertText": ""}


# 3) ROBOROCK (Akıllı Süpürge)
async def fetch_roborock():
    email = os.environ.get("ROBOROCK_EMAIL", "").strip()
    user_data_raw = os.environ.get("ROBOROCK_USER_DATA_JSON", "").strip()
    password = os.environ.get("ROBOROCK_PASSWORD", "").strip()
    if not email or (not user_data_raw and not password):
        return {"connected": False, "status": "unconfigured", "summary": "Secret bekleniyor", "metrics": [], "alertText": ""}
    try:
        from roborock.web_api import RoborockApiClient
        from roborock.containers import UserData

        api = RoborockApiClient(username=email)
        if user_data_raw:
            user_data = UserData.from_dict(json.loads(user_data_raw))
        else:
            user_data = await api.pass_login(password)

        home_data = await api.get_home_data_v2(user_data)
        devs = getattr(home_data, "devices", None) or []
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
            "alertText": "" if online else f"🤖 {name} çevrimdışı",
        }
    except Exception as e:
        print(f"Roborock error: {e}")
        return {"connected": False, "status": "warn", "summary": f"Bağlantı hatası: {str(e)[:80]}", "metrics": [], "alertText": ""}


# 4) XIAOMI (Hava Temizleyici)
def fetch_xiaomi():
    email = os.environ.get("XIAOMI_EMAIL", "").strip()
    password = os.environ.get("XIAOMI_PASSWORD", "").strip()
    country = os.environ.get("XIAOMI_COUNTRY", "de").strip() or "de"
    if not email or not password:
        return {"connected": False, "status": "unconfigured", "summary": "Secret bekleniyor", "metrics": [], "alertText": ""}
    try:
        from micloud import MiCloud

        mc = MiCloud(email, password)
        if not mc.login():
            return {"connected": False, "status": "warn", "summary": "Xiaomi giriş reddedildi (2FA/şifre)", "metrics": [], "alertText": ""}
        devices = mc.get_devices(country=country) or []
        purifier = next((d for d in devices if "airpurifier" in str(d.get("model", "")).lower() or "airp" in str(d.get("model", "")).lower()), devices[0] if devices else None)
        if not purifier:
            return {"connected": True, "status": "ok", "summary": "Xiaomi cihazı bulunamadı", "metrics": [], "alertText": ""}
        online = bool(purifier.get("isOnline", True))
        name = purifier.get("name") or "Xiaomi Hava Temizleyici"
        extra = purifier.get("extra") or {}
        metrics = [f"Durum: {'Çevrimiçi' if online else 'Çevrimdışı'}"]
        if extra.get("aqi") is not None:
            metrics.append(f"PM2.5: {extra.get('aqi')}")
        return {
            "connected": True,
            "status": "ok" if online else "warn",
            "summary": f"{name} aktif" if online else f"{name} çevrimdışı",
            "metrics": metrics,
            "alertText": "" if online else f"🌬️ {name} çevrimdışı",
        }
    except Exception as e:
        print(f"Xiaomi error: {e}")
        return {"connected": False, "status": "warn", "summary": f"Bağlantı hatası: {str(e)[:80]}", "metrics": [], "alertText": ""}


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
        fault = kv.get("fault", 0)
        food_low = bool(kv.get("food_shortage") or kv.get("grain_shortage") or (isinstance(fault, int) and fault > 0))
        battery = kv.get("battery_percentage")
        metrics = [f"Mama: {'AZALDI / HATA!' if food_low else 'Normal'}"]
        if battery is not None:
            metrics.append(f"Pil: %{battery}")
        if kv.get("feed_report") is not None:
            metrics.append(f"Son porsiyon: {kv.get('feed_report')}")
        return {
            "connected": True,
            "status": "alert" if food_low else "ok",
            "summary": "Mama azaldı veya tıkanma var!" if food_low else "Mama haznesi normal",
            "metrics": metrics,
            "alertText": "🍽️ PetZero mama azaldı / uyarı!" if food_low else "",
        }
    except Exception as e:
        print(f"PetZero/Tuya error: {e}")
        return {"connected": False, "status": "warn", "summary": f"Bağlantı hatası: {str(e)[:80]}", "metrics": [], "alertText": ""}


async def main():
    prev = {}
    if os.path.exists(OUTPUT_PATH):
        try:
            with open(OUTPUT_PATH, "r", encoding="utf-8") as f:
                prev = json.load(f) or {}
        except Exception:
            prev = {}

    prev_alerts = prev.get("lastAlerts") or {}

    devices = {
        "neakasa": await fetch_neakasa(),
        "petkit": await fetch_petkit(),
        "roborock": await fetch_roborock(),
        "xiaomi": fetch_xiaomi(),
        "petzero": fetch_petzero(),
    }

    new_alerts = {}
    notify_lines = []
    for k, d in devices.items():
        at = (d.get("alertText") or "").strip()
        if at:
            new_alerts[k] = at
            if prev_alerts.get(k) != at:
                notify_lines.append(at)

    # Build 14-day rolling catHistory (Neakasa visits/weight + Petkit water + PetZero food)
    cat_history = list(prev.get("catHistory") or [])
    today_str = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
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

    # Unified Cat Anomaly Analysis (14-day baseline)
    cat_anomalies = []
    hist_visits = [h["visits"] for h in cat_history[:-1] if isinstance(h.get("visits"), (int, float))]
    if visits_today is not None and len(hist_visits) >= 3:
        avg_v = sum(hist_visits) / len(hist_visits)
        if avg_v > 0 and abs(visits_today - avg_v) / avg_v >= 0.40:
            direction = "arttı" if visits_today > avg_v else "azaldı"
            cat_anomalies.append(f"🐾 Neakasa tuvalet sıklığı 14g ortalamaya ({avg_v:.1f}) göre {direction}: {visits_today:.0f} kez")
    hist_weights = [h["weightKg"] for h in cat_history[:-1] if isinstance(h.get("weightKg"), (int, float))]
    if weight_today is not None and len(hist_weights) >= 3:
        avg_w = sum(hist_weights) / len(hist_weights)
        if abs(weight_today - avg_w) >= 0.35:
            diff_w = weight_today - avg_w
            cat_anomalies.append(f"⚖️ Kedi kilosu 14g ortalamadan ({avg_w:.2f} kg) saptı: {weight_today:.2f} kg ({diff_w:+.2f} kg)")
    if water_issue and pk.get("alertText"):
        cat_anomalies.append(f"💧 Petkit Su Pınarı: {pk.get('alertText')}")
    if food_issue and pz.get("alertText"):
        cat_anomalies.append(f"🍖 PetZero Mama: {pz.get('alertText')}")

    for idx, ca in enumerate(cat_anomalies):
        ak = f"cat_anom_{idx}"
        new_alerts[ak] = ca
        if prev_alerts.get(ak) != ca and ca not in notify_lines:
            notify_lines.append(ca)

    if notify_lines:
        send_ntfy(
            title="🏡 ArslanLife Akıllı Ev & Kedi Uyarısı",
            message="\n".join(notify_lines),
            priority=4,
            tags=["cat", "house", "bell"],
        )

    out = {
        "updatedAt": now_iso(),
        "devices": devices,
        "catHistory": cat_history,
        "catAnomalies": cat_anomalies,
        "lastAlerts": new_alerts,
    }
    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print("Saved smart home status:", {k: v["status"] for k, v in devices.items()})


if __name__ == "__main__":
    asyncio.run(main())