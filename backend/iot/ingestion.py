"""Ingestion of real data: Open-Meteo (marine + weather) and Hub'Eau (river flow).

Everything is cached in PostgreSQL so the demo never depends on a live API call.
Every failure is written to error_events with its component name.
"""
import datetime as dt
import time
from collections import defaultdict
from threading import Lock

import requests

from . import config, db
from .errors import record_error, utcnow
from .spots import get_spot, list_spots, offshore_point

MARINE_VARS = [
    "wave_height", "wave_direction", "wave_period",
    "swell_wave_height", "swell_wave_direction", "swell_wave_period", "swell_wave_peak_period",
    "wind_wave_height", "sea_surface_temperature", "sea_level_height_msl",
]
WEATHER_VARS = ["temperature_2m", "precipitation", "wind_speed_10m", "wind_direction_10m", "wind_gusts_10m"]
ALL_VARS = MARINE_VARS + WEATHER_VARS


class IngestionError(RuntimeError):
    pass


def build_params(lat: float, lon: float, hourly: list[str], past_days: int = 3, forecast_days: int = 3) -> dict:
    return {
        "latitude": lat,
        "longitude": lon,
        "hourly": ",".join(hourly),
        "past_days": past_days,
        "forecast_days": forecast_days,
        "timezone": "UTC",
    }


def fetch_json(url: str, params: dict, component: str, retries: int = 2) -> dict:
    last_exc: Exception | None = None
    for attempt in range(retries + 1):
        try:
            resp = requests.get(url, params=params, timeout=config.HTTP_TIMEOUT,
                                headers={"User-Agent": "VigieSpot/0.1 (Nuit de l'Info 2026)"})
            resp.raise_for_status()
            return resp.json()
        except (requests.RequestException, ValueError) as exc:
            last_exc = exc
            if attempt < retries:
                time.sleep(1.5 * (attempt + 1))
    record_error(component, f"GET {url} failed after {retries + 1} attempts: {last_exc}",
                 "error", last_exc, {"params": params})
    raise IngestionError(str(last_exc))


def parse_hourly(payload: dict, variables: list[str]) -> list[dict]:
    """Turn Open-Meteo's column arrays into one dict per hour."""
    hourly = payload.get("hourly") or {}
    times = hourly.get("time") or []
    n = len(times)
    columns = {}
    for var in variables:
        values = hourly.get(var)
        if values is None or len(values) != n:
            values = [None] * n
        columns[var] = values
    return [{"time": t, **{v: columns[v][i] for v in variables}} for i, t in enumerate(times)]


def merge_rows(*row_lists: list[dict]) -> list[dict]:
    merged: dict[str, dict] = {}
    for rows in row_lists:
        for r in rows:
            target = merged.setdefault(r["time"], {"time": r["time"]})
            for key, value in r.items():
                if value is not None or key not in target:
                    target[key] = value
    return [merged[t] for t in sorted(merged)]


def upsert_conditions(spot_id: str, rows: list[dict]) -> int:
    cols = ["spot_id", "time", *ALL_VARS, "fetched_at"]
    now = utcnow()
    updates = ", ".join(f"{c}=COALESCE(excluded.{c}, conditions_hourly.{c})" for c in ALL_VARS)
    sql = (f"INSERT INTO conditions_hourly({', '.join(cols)}) VALUES ({', '.join('?' * len(cols))}) "
           f"ON CONFLICT(spot_id, time) DO UPDATE SET {updates}, fetched_at=excluded.fetched_at")
    values = [(spot_id, r["time"], *[r.get(v) for v in ALL_VARS], now) for r in rows]
    db.executemany(sql, values)
    return len(values)


def ingest_spot(spot: dict, past_days: int = 3, forecast_days: int = 3, retries: int = 2) -> dict:
    """Fetch marine and weather data for one spot. Partial success is kept."""
    sea_lat, sea_lon = offshore_point(spot["lat"], spot["lon"], spot["facing_deg"])
    result = {"spot_id": spot["id"], "marine": 0, "weather": 0, "errors": []}
    marine_rows, weather_rows = [], []
    try:
        payload = fetch_json(config.OPEN_METEO_MARINE_URL,
                             build_params(sea_lat, sea_lon, MARINE_VARS, past_days, forecast_days),
                             "ingestion.open-meteo.marine", retries)
        marine_rows = parse_hourly(payload, MARINE_VARS)
        if marine_rows and all(r["wave_height"] is None for r in marine_rows):
            record_error("ingestion.open-meteo.marine",
                         f"No wave data for {spot['id']} at ({sea_lat}, {sea_lon}): point may be on land",
                         "warning", context={"spot": spot["id"]})
        result["marine"] = len(marine_rows)
    except IngestionError as exc:
        result["errors"].append(f"marine: {exc}")
    try:
        payload = fetch_json(config.OPEN_METEO_WEATHER_URL,
                             build_params(spot["lat"], spot["lon"], WEATHER_VARS, past_days, forecast_days),
                             "ingestion.open-meteo.weather", retries)
        weather_rows = parse_hourly(payload, WEATHER_VARS)
        result["weather"] = len(weather_rows)
    except IngestionError as exc:
        result["errors"].append(f"weather: {exc}")
    rows = merge_rows(marine_rows, weather_rows)
    if rows:
        upsert_conditions(spot["id"], rows)
    return result


def ingest_all(only_demo: bool = False, past_days: int = 3, forecast_days: int = 3) -> list[dict]:
    """past_days up to 92 (Open-Meteo limit): 92 gives three months of REAL history for the models."""
    past_days = max(0, min(int(past_days), 92))
    spots = [s for s in list_spots() if s["is_demo"] or not only_demo]
    return [ingest_spot(s, past_days=past_days, forecast_days=forecast_days) for s in spots]


def _hour(t: dt.datetime) -> str:
    return t.strftime("%Y-%m-%dT%H:00")


def get_conditions(spot_id: str, hours_back: int = 24, hours_ahead: int = 72) -> list[dict]:
    now = dt.datetime.now(dt.timezone.utc)
    return db.query(
        "SELECT * FROM conditions_hourly WHERE spot_id = ? AND time >= ? AND time <= ? ORDER BY time",
        (spot_id, _hour(now - dt.timedelta(hours=hours_back)), _hour(now + dt.timedelta(hours=hours_ahead))),
    )


def cache_age_minutes(spot_id: str) -> float | None:
    row = db.query_one("SELECT MAX(fetched_at) AS last FROM conditions_hourly WHERE spot_id = ?", (spot_id,))
    if not row or not row["last"]:
        return None
    last = dt.datetime.fromisoformat(row["last"])
    return (dt.datetime.now(dt.timezone.utc) - last).total_seconds() / 60


_refresh_locks = defaultdict(Lock)
_last_attempt = {}


def get_conditions_cached(spot_id: str, hours_back: int = 24, hours_ahead: int = 72) -> dict:
    """Serve from cache; refresh from Open-Meteo when the cache is missing or old."""
    spot = get_spot(spot_id)
    if spot is None:
        raise KeyError(spot_id)
    refreshed = False
    with _refresh_locks[spot_id]:
        age = cache_age_minutes(spot_id)
        rows = get_conditions(spot_id, hours_back, hours_ahead)
        now = dt.datetime.now(dt.timezone.utc)
        horizon = min(now + dt.timedelta(hours=hours_ahead),
                      (now + dt.timedelta(days=6)).replace(hour=23))
        missing_hours = not rows or rows[-1]["time"] < _hour(horizon)
        if ((age is None or age > config.CACHE_MAX_AGE_MINUTES or missing_hours)
                and time.monotonic() >= _last_attempt.get(spot_id, float("-inf")) + 60):
            _last_attempt[spot_id] = time.monotonic()
            try:
                result = ingest_spot(spot, forecast_days=7, retries=0)
                refreshed = bool(result["marine"] or result["weather"])
            except Exception as exc:
                record_error("ingestion", f"refresh failed for {spot_id}: {exc}", "error", exc)
    if refreshed:
        rows = get_conditions(spot_id, hours_back, hours_ahead)
    return {
        "spot_id": spot_id,
        "rows": rows,
        "refreshed": refreshed,
        "cache_age_minutes": cache_age_minutes(spot_id),
        "attribution": "Weather and marine data by Open-Meteo.com (CC BY 4.0)",
        "notes": "Sea level includes tides at ~8 km resolution; coastal accuracy is limited (approximate).",
    }


# ---------------------------------------------------------------- Hub'Eau (river flow)

def find_stations(code_commune: str) -> list[dict]:
    """List hydrometric stations of a commune (INSEE code), to pick a spot's river station."""
    payload = fetch_json(f"{config.HUBEAU_URL}/referentiel/stations",
                         {"code_commune_station": code_commune, "format": "json", "size": 50},
                         "ingestion.hubeau")
    return payload.get("data", [])


def fetch_river_flow(code_entite: str, size: int = 500) -> int:
    """Real-time flow (grandeur_hydro=Q). Hub'Eau returns l/s in UTC; we store m3/s."""
    payload = fetch_json(f"{config.HUBEAU_URL}/observations_tr",
                         {"code_entite": code_entite, "grandeur_hydro": "Q", "size": size},
                         "ingestion.hubeau")
    rows = []
    for obs in payload.get("data", []):
        if obs.get("resultat_obs") is None or not obs.get("date_obs"):
            continue
        rows.append((code_entite, obs["date_obs"], float(obs["resultat_obs"]) / 1000.0))
    if not rows:
        record_error("ingestion.hubeau", f"No flow observations for station {code_entite}", "warning")
        return 0
    db.upsert("river_flow", ["station", "time", "flow_m3s"], ["station", "time"], rows)
    return len(rows)
