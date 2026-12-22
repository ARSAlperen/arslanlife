#!/usr/bin/env python3
"""
ArslanLife Akıllı Ev Uzaktan Kontrol Scripti (0 ₺ — GitHub Actions workflow_dispatch)
Desteklenen cihaz & aksiyonlar:
  neakasa : clean | level | silent_toggle
  petkit  : mode_continuous | mode_intermittent | mode_battery | pause
  roborock: start | pause | dock | find | oda_16_17
  xiaomi  : power_on | power_off | power_toggle | mode_auto | mode_sleep | mode_manual
  petzero : feed_1 | privacy_toggle

Uygulama komutu Firestore'a bırakır (radar/evkomut) ve burayı yalnız komutun rastgele kimliğiyle çağırır
(TARGET_DEVICE=komut, TARGET_ACTION=kimlik). Çalıştırma kayıtları herkese açıktır; "Evden çıkıyoruz" gibi bir
bilgi orada görünmemeli. Bu yüzden günlüğe komut adı, cihaz cevabı ve hata metni de yazılmaz.
"""

import asyncio
import json
import os
import re
import sys
import time


async def cmd_neakasa(action):
    email = os.environ.get("NEAKASA_EMAIL", "").strip()
    password = os.environ.get("NEAKASA_PASSWORD", "").strip()
    region_code = (os.environ.get("NEAKASA_REGION", "eu").strip() or "eu").upper()
    if not email or not password:
        raise RuntimeError("NEAKASA_EMAIL / NEAKASA_PASSWORD eksik")

    import neakasa_litterbox_sdk as sdk
    region_enum = getattr(sdk, "Region", None)
    reg = getattr(region_enum, region_code, region_code) if region_enum else region_code
    client_cls = getattr(sdk, "NeakasaClient", None) or getattr(sdk, "Client", None)
    client = client_cls(email, password, reg) if client_cls else None
    if hasattr(client, "login"):
        res = client.login()
        if asyncio.iscoroutine(res):
            await res
    devs = client.list_devices()
    if asyncio.iscoroutine(devs):
        devs = await devs
    if not devs:
        raise RuntimeError("Neakasa cihazı bulunamadı")
    d = devs[0]
    dev_name = getattr(d, "device_name", None) or (d.get("device_name") if isinstance(d, dict) else None)

    method_candidates = {
        "clean": ("clean", "start_clean", "clean_now", "trigger_clean"),
        "level": ("level", "sand_level", "level_sand", "start_level"),
        "silent_toggle": ("set_silent_mode", "toggle_silent_mode"),
    }.get(action, ())

    for fn in method_candidates:
        if hasattr(client, fn):
            m = getattr(client, fn)
            if action == "silent_toggle":
                st = client.get_status(dev_name)
                if asyncio.iscoroutine(st):
                    st = await st
                cur = bool(getattr(st, "silent_mode", False))
                r = m(dev_name, not cur)
            else:
                r = m(dev_name)
            if asyncio.iscoroutine(r):
                await r
            return
    raise RuntimeError("Kum kabı bu komutu desteklemiyor")


async def cmd_petkit(action):
    email = os.environ.get("PETKIT_EMAIL", "").strip()
    password = os.environ.get("PETKIT_PASSWORD", "").strip()
    region = os.environ.get("PETKIT_REGION", "TR").strip() or "TR"
    if not email or not password:
        raise RuntimeError("PETKIT_EMAIL / PETKIT_PASSWORD eksik")

    import aiohttp
    from pypetkitapi.client import PetKitClient
    from pypetkitapi.command import DeviceCommand, DeviceAction

    async with aiohttp.ClientSession() as session:
        client = PetKitClient(username=email, password=password, region=region, timezone="Europe/Istanbul", session=session)
        await client.get_devices_data()
        entities = list((client.petkit_entities or {}).values())
        if not entities:
            raise RuntimeError("Petkit cihazı bulunamadı")
        fountain = next((e for e in entities if "water" in type(e).__name__.lower() or "fountain" in type(e).__name__.lower()), entities[0])
        dev_id = getattr(fountain, "id", None) or getattr(fountain, "device_id", None)

        mode_map = {"mode_continuous": 1, "mode_intermittent": 2, "mode_battery": 3}
        if action in mode_map:
            res = await client.send_api_request(dev_id, DeviceCommand.UPDATE_SETTING, {"mode": mode_map[action]})
            if res is False or (isinstance(res, dict) and res.get("error")):
                raise RuntimeError("Su pınarı komutu reddetti")
            return

        if action == "pause":
            res = await client.send_api_request(dev_id, DeviceCommand.CONTROL_DEVICE, {DeviceAction.POWER: 0})
            if res is False or (isinstance(res, dict) and res.get("error")):
                raise RuntimeError("Su pınarı komutu reddetti")
            return

        raise RuntimeError(f"Petkit aksiyonu desteklenmedi: {action}")


async def cmd_roborock(action):
    email = os.environ.get("ROBOROCK_EMAIL", "").strip()
    user_data_raw = os.environ.get("ROBOROCK_USER_DATA_JSON", "").strip()
    if not email or not user_data_raw:
        raise RuntimeError("ROBOROCK_EMAIL / ROBOROCK_USER_DATA_JSON eksik")

    from roborock.devices.device_manager import UserParams, create_device_manager
    UserData = None
    for mod_name in ("roborock.data", "roborock.containers"):
        try:
            m = __import__(mod_name, fromlist=["UserData"])
            UserData = getattr(m, "UserData", None)
            if UserData is not None:
                break
        except ImportError:
            continue
    user_data = UserData.from_dict(json.loads(user_data_raw))
    dm = await asyncio.wait_for(create_device_manager(UserParams(username=email, user_data=user_data)), timeout=20)
    try:
        devices = await dm.get_devices()
        if not devices:
            raise RuntimeError("Roborock cihazı bulunamadı")
        dev = devices[0]
        v1 = getattr(dev, "v1_properties", None)
        cmd_api = getattr(v1, "command", None) if v1 else None
        rr_cmd_map = {
            "start": "app_start",
            "pause": "app_pause",
            "dock": "app_charge",
            "find": "find_me",
        }
        odalar = [int(n) for n in re.findall(r"\d+", action)] if action.startswith("oda_") else []
        raw_cmd = "app_segment_clean" if odalar else rr_cmd_map.get(action)
        params = [{"segments": odalar, "repeat": 1}] if odalar else None
        if not raw_cmd:
            raise RuntimeError(f"Bilinmeyen Roborock komutu: {action}")
        if cmd_api and hasattr(cmd_api, "send"):
            await asyncio.wait_for(cmd_api.send(raw_cmd, params), timeout=15)
        elif hasattr(dev, "send_command"):
            await asyncio.wait_for(dev.send_command(raw_cmd, params), timeout=15)
        else:
            raise RuntimeError("Roborock command API bulunamadı")
    finally:
        try:
            await dm.close()
        except Exception:
            pass


def cmd_xiaomi(action):
    session_raw = os.environ.get("XIAOMI_SESSION_JSON", "").strip()
    if not session_raw:
        raise RuntimeError("XIAOMI_SESSION_JSON eksik")
    from micloud import MiCloud

    sess = json.loads(session_raw)
    mc = MiCloud("user", "pass")
    mc.user_id = str(sess.get("user_id") or sess.get("userId") or "")
    mc.cuser_id = str(sess.get("cuser_id") or sess.get("cUserId") or mc.user_id)
    mc.ssecurity = str(sess.get("ssecurity") or "")
    mc.service_token = str(sess.get("service_token") or sess.get("serviceToken") or "")
    if hasattr(mc, "_init_session"):
        mc._init_session()

    country = str(sess.get("country") or os.environ.get("XIAOMI_COUNTRY", "sg")).strip() or "sg"
    purifier = None
    for rc in dict.fromkeys([country, "sg", "de", "cn", "ru", "us"]):
        devs = mc.get_devices(country=rc) or []
        cand = next((d for d in devs if any(k in str(d.get("model", "")).lower() for k in ("airpurifier", "airp", "zhimi.air", "xiaomi.air"))), None)
        if cand:
            purifier = cand
            country = rc
            break
    if not purifier:
        raise RuntimeError("Xiaomi hava temizleyici bulunamadı")
    did = str(purifier.get("did"))

    def _miot_set(siid, piid, value):
        payload = {"data": json.dumps({"params": [{"did": did, "siid": siid, "piid": piid, "value": value}]})}
        res = mc.request_country("/miotspec/prop/set", country, payload)
        if isinstance(res, (bytes, str)):
            res = json.loads(res)
        if any(isinstance(x, dict) and x.get("code") not in (0, 1) for x in (res or {}).get("result") or [{"code": -1}]):
            raise RuntimeError("Hava temizleyici komutu kabul etmedi")

    if action == "power_toggle":
        gp = {"data": json.dumps({"params": [{"did": did, "siid": 2, "piid": 1}]})}
        cur_raw = mc.request_country("/miotspec/prop/get", country, gp)
        if isinstance(cur_raw, (bytes, str)):
            cur_raw = json.loads(cur_raw)
        cur_on = bool(((cur_raw or {}).get("result") or [{}])[0].get("value", True))
        _miot_set(2, 1, not cur_on)
    elif action == "power_on":
        _miot_set(2, 1, True)
    elif action == "power_off":
        _miot_set(2, 1, False)
    elif action == "mode_auto":
        _miot_set(2, 4, 0)
    elif action == "mode_sleep":
        _miot_set(2, 4, 1)
    elif action == "mode_manual":
        _miot_set(2, 4, 2)
    else:
        raise RuntimeError(f"Bilinmeyen Xiaomi komutu: {action}")


def cmd_petzero(action):
    access_id = os.environ.get("TUYA_ACCESS_ID", "").strip()
    access_secret = os.environ.get("TUYA_ACCESS_SECRET", "").strip()
    device_id = os.environ.get("TUYA_DEVICE_ID", "").strip()
    region = os.environ.get("TUYA_REGION", "eu").strip() or "eu"
    if not access_id or not access_secret or not device_id:
        raise RuntimeError("TUYA secret bilgileri eksik")

    import tinytuya
    c = tinytuya.Cloud(apiRegion=region, apiKey=access_id, apiSecret=access_secret, apiDeviceID=device_id)

    if action.startswith("feed_"):
        try:
            portions = max(1, min(10, int(action.split("_", 1)[1])))
        except Exception:
            portions = 1

        # Discover device's supported function DP codes first if available
        candidate_codes = ["feed_publish", "manual_feed", "feed_num", "quick_feed", "manual_feeding", "feed"]
        try:
            fn_res = c.cloudrequest(f"/v1.0/iot-03/devices/{device_id}/functions") or {}
            fn_list = (fn_res.get("result") or {}).get("functions") or []
            fn_codes = [str(f.get("code", "")).strip() for f in fn_list if isinstance(f, dict) and f.get("code")]
            feed_like = [fc for fc in fn_codes if "feed" in fc.lower() and "voice" not in fc.lower() and "record" not in fc.lower()]
            if feed_like:
                candidate_codes = list(dict.fromkeys(candidate_codes + feed_like))
        except Exception as fe:
            print("PetZero functions probe note:", type(fe).__name__)

        for code in candidate_codes:
            res = c.sendcommand(device_id, {"commands": [{"code": code, "value": portions}]}) or {}
            if res.get("success"):
                return
            # Also try Tuya v2.0 shadow property issue for camera feeders
            try:
                res2 = c.cloudrequest(
                    f"/v2.0/cloud/thing/{device_id}/shadow/properties/issue",
                    action="POST",
                    post={"properties": {code: portions}},
                ) or {}
                if res2.get("success"):
                    return
            except Exception as e2:
                print("PetZero v2 shadow note:", type(e2).__name__)

        raise RuntimeError("Mama kabı komutu reddetti")

    elif action == "privacy_toggle":
        st = c.getstatus(device_id) or {}
        kv = {str(x.get("code", "")).lower(): x.get("value") for x in (st.get("result") or []) if isinstance(x, dict)}
        cur = bool(kv.get("basic_private", False))
        res = c.sendcommand(device_id, {"commands": [{"code": "basic_private", "value": not cur}]}) or {}
        if not res.get("success"):
            raise RuntimeError("Mama kabı komutu reddetti")
    else:
        raise RuntimeError(f"Bilinmeyen PetZero komutu: {action}")


# Uygulamanın gönderebileceği komutlar; bunun dışında hiçbir şey çalışmaz.
IZINLI = {
    "neakasa": r"clean|level|silent_toggle",
    "petkit": r"mode_continuous|mode_intermittent|mode_battery|pause",
    "roborock": r"start|pause|dock|find|oda(_\d{1,3}){1,12}",
    "xiaomi": r"power_on|power_off|power_toggle|mode_auto|mode_sleep|mode_manual",
    "petzero": r"feed_([1-9]|10)|privacy_toggle",
}
KOMUT_OMRU = 15 * 60  # saniye; sırada beklemiş eski bir komut sonradan çalışmasın


async def calistir(device, action):
    if not re.fullmatch(IZINLI.get(device, r"(?!)"), action):
        raise RuntimeError("Bu komut tanınmıyor")
    if device == "neakasa":
        await cmd_neakasa(action)
    elif device == "petkit":
        await cmd_petkit(action)
    elif device == "roborock":
        await cmd_roborock(action)
    elif device == "xiaomi":
        await asyncio.to_thread(cmd_xiaomi, action)
    else:
        await asyncio.to_thread(cmd_petzero, action)


async def cihaz_sirasi(device, komutlar):
    """Aynı cihazın komutları sırayla gider; biri olmazsa o cihazın kalanı denenmez."""
    sonuc = []
    for action in komutlar:
        try:
            await asyncio.wait_for(calistir(device, action), timeout=70)
            sonuc.append({"cihaz": device, "komut": action, "tamam": True, "neden": ""})
        except Exception as e:
            print(f"Adım tamamlanamadı: {type(e).__name__}")
            neden = str(e) if type(e) is RuntimeError else "Cihazın bulutu cevap vermedi"
            sonuc.append({"cihaz": device, "komut": action, "tamam": False, "neden": neden})
            break
    return sonuc


def bekleyen_komut(kimlik):
    import ev_veri
    k = next((x for x in ev_veri.oku("evkomut").get("l") or [] if x.get("id") == kimlik), None)
    if not k:
        raise RuntimeError("Komut bulunamadı")
    if time.time() - float(k.get("ts") or 0) / 1000 > KOMUT_OMRU:
        raise RuntimeError("Komutun süresi geçmiş")
    if ev_veri.oku("evsonuc").get("id") == kimlik:
        raise RuntimeError("Komut zaten çalışmış")
    return [str(a).split(":", 1) for a in (k.get("adimlar") or [])[:8] if ":" in str(a)]


async def main():
    device = (os.environ.get("TARGET_DEVICE") or "").strip().lower()
    action = (os.environ.get("TARGET_ACTION") or "").strip().lower()
    if not device or not action:
        print("TARGET_DEVICE ve TARGET_ACTION gerekli")
        return 1
    try:
        adimlar = bekleyen_komut(action) if device == "komut" else [[device, action]]
    except RuntimeError as e:
        print(e)
        return 1
    sira = {}
    for c, a in adimlar:
        sira.setdefault(c, []).append(a)
    sonuc = [x for l in await asyncio.gather(*(cihaz_sirasi(c, l) for c, l in sira.items())) for x in l]
    if device == "komut":
        import ev_veri
        ev_veri.yaz("evsonuc", {"id": action, "updatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "adimlar": sonuc})
    olan = sum(x["tamam"] for x in sonuc)
    print(f"{olan}/{len(adimlar)} adım tamam")
    return 0 if olan == len(adimlar) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
