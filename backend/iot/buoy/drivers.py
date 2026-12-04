"""Real-world drivers for the buoy digital twin, read from cached Open-Meteo data.

The buoy itself is simulated (the myDiL challenge asks for simulated data), but what pushes it is real:
sea-surface temperature, rain, sea level (tide + surge) and wave height for the spot, hourly, from
Open-Meteo. Turbidity and salinity are modelled from these real inputs (no open real-time turbidity
sensor exists at these spots).

Window: 72 h of past data + 72 h of forecast. In 'replay' mode the twin walks through that window at
10 simulated minutes per tick (×300 at 2 s per tick) and loops; in 'live' mode it follows the real clock.
"""
from __future__ import annotations

import datetime as dt

from bisect import bisect_left
from math import exp

from .. import db


EPOCH = dt.datetime(2026, 1, 1)


def _hours(t: dt.datetime) -> float:
    return (t.replace(tzinfo=None) - EPOCH).total_seconds() / 3600


def interpolate(h, hours, values):
    right = bisect_left(hours, h)
    if right == 0:
        return values[0]
    if right == len(hours):
        return values[-1]
    left = right - 1
    weight = (h - hours[left]) / (hours[right] - hours[left])
    return values[left] + weight * (values[right] - values[left])


class RealDrivers:
    def __init__(self, spot_id: str, back_hours: int = 72, ahead_hours: int = 72, min_rows: int = 24):
        self.spot_id, self.back, self.ahead, self.min_rows = spot_id, back_hours, ahead_hours, min_rows
        self.ok = False
        self.reload()

    def reload(self) -> bool:
        now = dt.datetime.now(dt.timezone.utc).replace(minute=0, second=0, microsecond=0, tzinfo=None)
        lo = (now - dt.timedelta(hours=self.back)).strftime("%Y-%m-%dT%H:00")
        hi = (now + dt.timedelta(hours=self.ahead)).strftime("%Y-%m-%dT%H:00")
        rows = db.query(
            "SELECT time, precipitation, sea_level_height_msl, sea_surface_temperature, wave_height, swell_wave_height "
            "FROM conditions_hourly WHERE spot_id = ? AND time >= ? AND time <= ? ORDER BY time",
            (self.spot_id, lo, hi))
        if len(rows) < self.min_rows:
            self.ok = False
            return False
        times = [dt.datetime.fromisoformat(row["time"]).replace(tzinfo=dt.timezone.utc) for row in rows]
        self.t = [_hours(t) for t in times]

        def series(column, fallback=None):
            points = [(h, row[column]) for h, row in zip(self.t, rows) if row[column] is not None]
            if not points:
                return [fallback] * len(rows)
            hours, values = zip(*points)
            return [interpolate(h, hours, values) for h in self.t]

        self.rain = [max(0, rain) for rain in series("precipitation", 0.0)]
        self.sea = series("sea_level_height_msl", 0.0)
        self.sst = series("sea_surface_temperature")
        self.wave = series("wave_height")
        if self.wave[0] is None:
            self.wave = series("swell_wave_height", 1.0)
        self.flow = []
        reservoir = 0.0
        for moment, rain in zip(times, self.rain):
            reservoir = reservoir * exp(-1 / 36) + 0.04 * rain
            base = 0.7 if moment.month in (10, 11, 12, 1, 2, 3) else 0.4
            self.flow.append(min(10, base + reservoir))
        self.tide_amp = max(0.5, max(abs(level) for level in self.sea))
        self.start, self.end = times[0], times[-1]
        self.ok = True
        return True

    def at(self, when: dt.datetime) -> dict | None:
        if not self.ok:
            return None
        h = _hours(when)
        if h < self.t[0] or h > self.t[-1]:
            return None
        sst = interpolate(h, self.t, self.sst) if self.sst[0] is not None else None
        sea = interpolate(h, self.t, self.sea)
        return {
            "sst": None if sst is None else round(sst, 2),
            "rain_mm_h": round(self.rain[bisect_left(self.t, h)], 2),
            "sea_level": round(sea, 2),
            "tide": min(1, max(-1, sea / self.tide_amp)),
            "wave_height": round(interpolate(h, self.t, self.wave), 2),
            "flow_ratio": round(interpolate(h, self.t, self.flow), 2),
        }

    def status(self) -> dict:
        if not self.ok:
            return {"source": "simulated", "note": "No cached Open-Meteo data; using simulated weather inputs."}
        return {"source": "open-meteo", "window_utc": [self.start.strftime("%Y-%m-%dT%H:%M"), self.end.strftime("%Y-%m-%dT%H:%M")]}
