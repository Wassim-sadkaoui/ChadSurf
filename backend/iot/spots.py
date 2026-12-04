"""Spot reference data: seed from CSV, query, and compute an offshore query point."""
import csv
import math
import os

from . import db

DATA_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "spots.csv")

COLUMNS = ("id", "name", "town", "region", "lat", "lon", "facing_deg",
           "river_station", "bathing_site", "is_demo")


def seed_spots(path: str = DATA_PATH) -> int:
    with open(path, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    values = []
    for r in rows:
        values.append((
            r["id"], r["name"], r["town"], r["region"], float(r["lat"]), float(r["lon"]),
            float(r["facing_deg"]), r["river_station"] or None, r["bathing_site"] or None,
            int(r["is_demo"] or 0),
        ))
    db.upsert("spots", list(COLUMNS), ["id"], values)
    return len(values)


def list_spots() -> list[dict]:
    return db.query("SELECT * FROM spots ORDER BY region, lat DESC")


def get_spot(spot_id: str) -> dict | None:
    return db.query_one("SELECT * FROM spots WHERE id = ?", (spot_id,))


def offshore_point(lat: float, lon: float, facing_deg: float, km: float = 2.0) -> tuple[float, float]:
    """Move `km` towards the sea so marine models return a sea cell, not land."""
    bearing = math.radians(facing_deg)
    dlat = km * math.cos(bearing) / 111.0
    dlon = km * math.sin(bearing) / (111.0 * math.cos(math.radians(lat)))
    return round(lat + dlat, 4), round(lon + dlon, 4)
