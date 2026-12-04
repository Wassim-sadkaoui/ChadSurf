import os

# Buoy simulator: one tick every TICK_SECONDS of real time,
# each tick advances simulated time by SIM_MINUTES_PER_TICK.
TICK_SECONDS = float(os.getenv("VIGIE_TICK_SECONDS", "2"))
SIM_MINUTES_PER_TICK = int(os.getenv("VIGIE_SIM_MINUTES_PER_TICK", "10"))
ENABLE_SIMULATOR = os.getenv("VIGIE_ENABLE_SIMULATOR", "1") == "1"
# replay: walk through the last 72 h + next 72 h of REAL Open-Meteo data at SIM_MINUTES_PER_TICK, then loop
# live:   follow the real clock (slow-moving curves, real time)
BUOY_MODE = os.getenv("VIGIE_BUOY_MODE", "replay").strip().lower()
DEMO_SPOTS = [s for s in os.getenv("VIGIE_DEMO_SPOTS", "la-barre,cote-des-basques,la-graviere").split(",") if s]

# External APIs
OPEN_METEO_MARINE_URL = "https://marine-api.open-meteo.com/v1/marine"
OPEN_METEO_WEATHER_URL = "https://api.open-meteo.com/v1/forecast"
HUBEAU_URL = "https://hubeau.eaufrance.fr/api/v2/hydrometrie"
HTTP_TIMEOUT = float(os.getenv("VIGIE_HTTP_TIMEOUT", "10"))
CACHE_MAX_AGE_MINUTES = int(os.getenv("VIGIE_CACHE_MAX_AGE_MINUTES", "60"))

