#!/usr/bin/env python3
"""ArslanLife — JARVIS Proaktif Sabah (08:30) ve Akşam (19:30) Brifingi (0 ₺)"""

import datetime
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SMARTHOME_PATH = ROOT / "data" / "smarthome.json"
FEED_PATH = ROOT / "data" / "feed.json"
APP_URL = "https://arsalperen.github.io/arslanlife/?open=jarvis"

TR_TZ = datetime.timezone(datetime.timedelta(hours=3))
WMO_TR = {
    0: "Açık", 1: "Az bulutlu", 2: "Parçalı bulutlu", 3: "Kapalı",
    45: "Sisli", 48: "Kırağı sisli", 51: "Hafif çiseleme", 53: "Çiseleme",
    55: "Yoğun çiseleme", 61: "Hafif yağmur", 63: "Yağmurlu", 65: "Sağanak yağmur",
    71: "Hafif kar", 73: "Karlı", 75: "Yoğun kar", 80: "Sağanak", 95: "Gök gürültülü"
}


def load_json(path: Path) -> dict:
    try:
        if path.exists():
            return json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        print(f"[warn] {path.name} okunamadı: {exc}")
    return {}


def fetch_ankara_weather() -> str:
    url = (
        "https://api.open-meteo.com/v1/forecast"
        "?latitude=39.95&longitude=32.67"
        "&current=temperature_2m,weather_code"
        "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max"
        "&timezone=Europe%2FIstanbul&forecast_days=1"
    )
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "ArslanLife-Jarvis/8.0"})
        with urllib.request.urlopen(req, timeout=12) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        cur = data.get("current", {})
        daily = data.get("daily", {})
        t_now = cur.get("temperature_2m")
        code = int(cur.get("weather_code", 0) or 0)
        desc = WMO_TR.get(code, "Değişken")
        t_min = (daily.get("temperature_2m_min") or [None])[0]
        t_max = (daily.get("temperature_2m_max") or [None])[0]
        rain = (daily.get("precipitation_probability_max") or [0])[0]
        parts = [f"Ankara {t_now}°C ({desc})"]
        if t_min is not None and t_max is not None:
            parts.append(f"{round(t_min)}°/{round(t_max)}°C")
        if rain and int(rain) >= 30:
            parts.append(f"yağış %{int(rain)}")
        return " • ".join(parts)
    except Exception as exc:
        print(f"[warn] Hava durumu alınamadı: {exc}")
        return "Ankara hava verisi alınamadı"


def summarize_smarthome(sh: dict) -> tuple[str, list[str]]:
    devices = sh.get("devices") if isinstance(sh, dict) else {}
    if not isinstance(devices, dict) or not devices:
        return "Akıllı ev verisi yok", []

    notes = []
    alerts = []

    nk = devices.get("neakasa") or {}
    if nk:
        sand = nk.get("sand_percent")
        bucket_full = bool(nk.get("bucket_full"))
        if bucket_full:
            alerts.append("Neakasa atık kutusu DOLU")
        if sand is not None and sand < 40:
            alerts.append(f"Neakasa kum düşük (%{sand})")
        cats = nk.get("cats") or []
        cat_txt = f", {cats[0].get('name', 'Luna')} {cats[0].get('weight')}kg" if cats else ""
        notes.append(f"Neakasa kum %{sand if sand is not None else '?'}{cat_txt}")

    pz = devices.get("petzero") or {}
    if pz:
        st = str(pz.get("food_status_label") or pz.get("food_storage_status") or "").strip()
        if str(pz.get("food_storage_status") or "").lower() in ("less", "empty", "low") or "az" in st.lower():
            alerts.append(f"PetZero mama haznesi {st or 'AZ'}")
        elif st:
            notes.append(f"PetZero mama: {st}")

    pk = devices.get("petkit") or {}
    if pk:
        if pk.get("lack_warning"):
            alerts.append("PetKit su pınarı suyu AZ")
        bat = pk.get("battery_percent")
        if bat is not None and bat < 25:
            alerts.append(f"PetKit pil düşük (%{bat})")

    rr = devices.get("roborock") or {}
    if rr:
        notes.append(f"Roborock {rr.get('state_label') or rr.get('state') or 'hazır'} (%{rr.get('battery', '?')})")

    xm = devices.get("xiaomi") or {}
    if xm and xm.get("pm25") is not None:
        pm = xm.get("pm25")
        notes.append(f"Hava PM2.5: {pm}")
        if pm >= 35:
            alerts.append(f"Ev havası PM2.5 yüksek ({pm})")

    summary = " | ".join(notes) if notes else "Tüm cihazlar normal"
    return summary, alerts


def pregnancy_status(now_tr: datetime.datetime) -> str:
    start = datetime.date(2026, 7, 23)
    csection = datetime.date(2027, 4, 8)
    today = now_tr.date()
    days_elapsed = max(0, (today - start).days)
    weeks, rem = divmod(days_elapsed, 7)
    days_left = max(0, (csection - today).days)
    return f"{weeks}+{rem} hafta (planlı tarihe {days_left} gün)"


def build_gemini_briefing(mode: str, weather: str, sh_summary: str, alerts: list[str], headlines: list[str], preg: str) -> str:
    api_key = (os.environ.get("GEMINI_API_KEY") or "").strip()
    if not api_key:
        return ""

    period_label = "Sabah Brifingi (08:30)" if mode == "morning" else "Akşam Özeti (19:30)"
    prompt = (
        f"Sen JARVIS — ArslanLife uygulamasının zeki, kibar ve hafif esprili Türkçe kişisel asistanısın. "
        f"Alperen ve Zeynep için telefon bildirimi olarak gidecek kısa bir {period_label} yaz.\n\n"
        f"VERİLER:\n"
        f"- Hava: {weather}\n"
        f"- Gebelik: {preg}\n"
        f"- Akıllı Ev & Kediler: {sh_summary}\n"
        f"- Acil Uyarılar: {', '.join(alerts) if alerts else 'Yok'}\n"
        f"- Gündem Başlıkları: {' | '.join(headlines[:3]) if headlines else 'Yok'}\n\n"
        f"KURALLAR:\n"
        f"- En fazla 420 karakter, 3-4 kısa satır olsun (iPhone push bildirimine sığsın).\n"
        f"- Acil uyarı varsa en başta belirt.\n"
        f"- Hafif zeki bir Jarvis esprisi ekle ama abartma.\n"
        f"- Markdown yıldız/başlık kullanma, düz temiz metin + 2-3 emoji kullan."
    )

    body = json.dumps({
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.7, "maxOutputTokens": 260}
    }).encode("utf-8")

    for model in ("gemini-2.5-flash", "gemini-2.0-flash"):
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        try:
            req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=20) as resp:
                res = json.loads(resp.read().decode("utf-8"))
            text = (
                res.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
                .strip()
            )
            if text:
                return text[:550]
        except Exception as exc:
            print(f"[warn] Gemini ({model}) başarısız: {exc}")
    return ""


def send_ntfy(topic: str, title: str, message: str, urgent: bool = False) -> None:
    url = f"https://ntfy.sh/{topic.strip()}"
    headers = {
        "Title": title.encode("utf-8"),
        "Priority": "high" if urgent else "default",
        "Tags": "robot,warning" if urgent else "robot,sparkles",
        "Click": APP_URL,
        "Content-Type": "text/plain; charset=utf-8",
    }
    req = urllib.request.Request(url, data=message.encode("utf-8"), headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=15) as resp:
        print(f"[ok] ntfy gönderildi (HTTP {resp.status})")


def main() -> int:
    topic = (os.environ.get("NTFY_TOPIC") or "").strip()
    if not topic:
        print("[info] NTFY_TOPIC tanımlı değil, brifing atlanıyor.")
        return 0

    now_tr = datetime.datetime.now(TR_TZ)
    mode_env = (os.environ.get("BRIEFING_MODE") or "auto").strip().lower()
    if mode_env in ("morning", "evening"):
        mode = mode_env
    else:
        mode = "morning" if now_tr.hour < 14 else "evening"

    weather = fetch_ankara_weather()
    sh = load_json(SMARTHOME_PATH)
    sh_summary, alerts = summarize_smarthome(sh)
    feed = load_json(FEED_PATH)
    headlines = [
        str(c.get("title", "")).strip()
        for c in (feed.get("cards") or [])[:4]
        if isinstance(c, dict) and c.get("title")
    ]
    preg = pregnancy_status(now_tr)

    ai_text = build_gemini_briefing(mode, weather, sh_summary, alerts, headlines, preg)
    if not ai_text:
        greet = "Günaydın Alperen & Zeynep, sistemler çevrimiçi." if mode == "morning" else "İyi akşamlar, günün kısa özeti hazır."
        lines = [greet, f"⛅ {weather}"]
        if alerts:
            lines.append(f"⚠️ Dikkat: {', '.join(alerts)}")
        else:
            lines.append(f"🏠 Ev & Kediler: {sh_summary}")
        if headlines:
            lines.append(f"📰 Gündem: {headlines[0]}")
        ai_text = "\n".join(lines)

    title = "JARVIS • Sabah Brifingi" if mode == "morning" else "JARVIS • Akşam Özeti"
    print(f"[info] {title}\n{ai_text}")
    try:
        send_ntfy(topic, title, ai_text, urgent=bool(alerts))
    except urllib.error.URLError as exc:
        print(f"[error] ntfy hatası: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
