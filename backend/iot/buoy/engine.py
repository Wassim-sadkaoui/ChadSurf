"""Buoy engine: tick the simulators, detect anomalies, persist, raise alerts, broadcast to live clients."""
from __future__ import annotations

import asyncio
import datetime as dt
import threading
import zlib

from .. import db
from ..errors import record_error, utcnow
from .detector import THRESHOLDS, Detector, breach_level
from .drivers import RealDrivers
from .simulator import BuoySimulator, Reading

CLOSE_AFTER_NORMAL_TICKS = 3


class AlertManager:
    """One open alert per (spot, metric); escalates warning -> critical; closes after 3 normal ticks."""

    def __init__(self):
        self.open: dict[tuple[str, str], dict] = {}
        self.normal_streak: dict[tuple[str, str], int] = {}

    def evaluate(self, spot_id: str, reading: Reading) -> list[dict]:
        changes = []
        for metric, th in THRESHOLDS.items():
            key = (spot_id, metric)
            value = getattr(reading, metric)
            level = breach_level(metric, value)
            current = self.open.get(key)
            threshold = th[level] if level else th["warning"]
            if level and current is None:
                msg = (f"{th['label']} {value} {th['unit']} at {spot_id}: "
                       f"{level} threshold crossed ({threshold} {th['unit']}).")
                alert_id = db.insert(
                    "INSERT INTO alerts(spot_id, metric, level, value, threshold, message, sim_time, opened_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (spot_id, metric, level, value, threshold, msg, reading.sim_time, utcnow()))
                current = {"id": alert_id, "spot_id": spot_id, "metric": metric, "level": level, "value": value,
                           "threshold": threshold, "message": msg, "sim_time": reading.sim_time, "state": "opened"}
                self.open[key] = current
                self.normal_streak[key] = 0
                changes.append(dict(current))
            elif level and current is not None:
                self.normal_streak[key] = 0
                if level == "critical" and current["level"] == "warning":
                    msg = f"{th['label']} {value} {th['unit']} at {spot_id}: alert escalated to critical."
                    db.execute("UPDATE alerts SET level = ?, value = ?, threshold = ?, message = ? WHERE id = ?",
                               (level, value, threshold, msg, current["id"]))
                    current.update(level=level, value=value, threshold=threshold, message=msg, state="escalated")
                    changes.append(dict(current))
            elif current is not None:
                self.normal_streak[key] = self.normal_streak.get(key, 0) + 1
                if self.normal_streak[key] >= CLOSE_AFTER_NORMAL_TICKS:
                    db.execute("UPDATE alerts SET closed_at = ? WHERE id = ?", (utcnow(), current["id"]))
                    current.update(state="closed", message=f"{th['label']} returned to normal at {spot_id}.")
                    changes.append(dict(current))
                    del self.open[key]
        return changes

    def has_open(self, spot_id: str) -> bool:
        return any(k[0] == spot_id for k in self.open)


RELOAD_EVERY_TICKS = 150  # pick up fresh Open-Meteo data (or the first ingestion) regularly


class BuoyEngine:
    def __init__(self, spot_ids: list[str], minutes_per_tick: float = 10, seed: int = 2026,
                 mode: str = "replay", use_real: bool = True):
        self.mode = mode
        self.drivers = {sid: RealDrivers(sid) for sid in spot_ids} if use_real else {}
        self.sims = {}
        for sid in spot_ids:
            drv = self.drivers.get(sid)
            start = None
            if drv is not None and drv.ok and mode == "replay":
                start = drv.start
            self.sims[sid] = BuoySimulator(sid, seed=seed + zlib.crc32(sid.encode()) % 1000,
                                           minutes_per_tick=minutes_per_tick, start=start,
                                           drivers=drv if drv is not None and drv.ok else None)
        self.ticks = 0
        self.detectors = {sid: Detector() for sid in spot_ids}
        self.alerts = AlertManager()
        for alert in db.query("SELECT * FROM alerts WHERE closed_at IS NULL"):
            key = (alert["spot_id"], alert["metric"])
            self.alerts.open[key] = alert
            self.alerts.normal_streak[key] = 0
        self.last_kind: dict[str, str] = {}
        self.subscribers: set[asyncio.Queue] = set()
        self.lock = threading.Lock()

    # -------------------------------------------------------------- one step
    def _refresh_drivers(self, spot_id: str) -> None:
        """Attach real drivers once data exists; in replay mode, loop back to the start of the real window."""
        drv, sim = self.drivers.get(spot_id), self.sims[spot_id]
        if drv is None:
            return
        if not drv.ok or self.ticks % RELOAD_EVERY_TICKS == 0:
            was_ok = drv.ok
            if drv.reload() and (not was_ok or sim.drivers is None):
                sim.drivers = drv
                if self.mode == "replay":
                    sim.t = drv.start
        if drv.ok and sim.drivers is not None:
            if self.mode == "replay" and sim.t >= drv.end:
                drv.reload()
                sim.t = drv.start
            elif self.mode == "live":
                sim.t = dt.datetime.now(dt.timezone.utc).replace(second=0, microsecond=0) - dt.timedelta(minutes=sim.minutes_per_tick)

    def drivers_status(self, spot_id: str) -> dict:
        sim = self.sims[spot_id]
        drv = self.drivers.get(spot_id)
        if drv is None or not drv.ok or sim.drivers is None:
            return {"source": "simulated", "mode": self.mode,
                    "note": "Simulated weather inputs. Import Open-Meteo data to drive the buoy with recorded conditions."}
        return {"source": "open-meteo", "mode": self.mode, "window_utc": drv.status()["window_utc"],
                "values": sim.last_drivers}

    def tick_spot(self, spot_id: str) -> dict:
        with self.lock, db.transaction():
            self._refresh_drivers(spot_id)
            reading = self.sims[spot_id].step()
            det = self.detectors[spot_id].update(reading)
            row_id = db.insert(
                "INSERT INTO sensor_readings(spot_id, sim_time, created_at, water_temp, salinity, turbidity, "
                "rain_mm, label, score, explanation, true_state) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (spot_id, reading.sim_time, utcnow(), reading.water_temp, reading.salinity, reading.turbidity,
                 reading.rain_mm, det.label, det.score, det.explanation, reading.true_state))

            # sensor faults go to the error log (once per fault episode), never to public alerts
            previous = self.last_kind.get(spot_id)
            if det.kind == "fault" and previous != det.label:
                record_error(f"sensor.buoy.{spot_id}", det.explanation, "warning",
                             context={"sim_time": reading.sim_time, "label": det.label})
            self.last_kind[spot_id] = det.label

            alert_changes = [] if det.kind == "fault" else self.alerts.evaluate(spot_id, reading)
            return {
                "type": "reading",
                "spot_id": spot_id,
                "reading": {
                    "id": row_id, "sim_time": reading.sim_time, "water_temp": reading.water_temp,
                    "salinity": reading.salinity, "turbidity": reading.turbidity, "rain_mm": reading.rain_mm,
                    "label": det.label, "score": round(det.score, 2), "explanation": det.explanation,
                },
                "alerts": alert_changes,
                "spot_alert_open": self.alerts.has_open(spot_id),
                "drivers": self.drivers_status(spot_id),
            }

    def tick_all(self) -> list[dict]:
        self.ticks += 1
        return [self.tick_spot(sid) for sid in self.sims]

    def force_overshoot(self, spot_id: str) -> dict:
        with self.lock:
            self.sims[spot_id].force_overshoot()
        return self.tick_spot(spot_id)

    # -------------------------------------------------------------- live stream
    def subscribe(self) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=500)
        self.subscribers.add(q)
        return q

    def unsubscribe(self, q: asyncio.Queue) -> None:
        self.subscribers.discard(q)

    def publish(self, payload: dict) -> None:
        for q in list(self.subscribers):
            try:
                q.put_nowait(payload)
            except asyncio.QueueFull:
                pass

    async def run(self, tick_seconds: float) -> None:
        while True:
            try:
                for payload in await asyncio.to_thread(self.tick_all):
                    self.publish(payload)
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # keep the loop alive whatever happens
                record_error("buoy.engine", f"tick failed: {exc}", "error", exc)
            await asyncio.sleep(tick_seconds)
