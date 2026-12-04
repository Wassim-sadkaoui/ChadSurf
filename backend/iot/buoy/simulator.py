"""Credible simulation of a coastal water-quality buoy.

Signals (one reading per tick, default 10 simulated minutes):
  - water_temp (degC): seasonal base + daily cycle + slow drift + noise; river water is colder in winter.
  - salinity (PSU): open-sea ~35, lowered by the river plume and, near estuaries, at low tide.
  - turbidity (NTU): low baseline, tidal resuspension, strong rise during a rain-driven river plume.
  - rain_mm: rain gauge on the lifeguard post; rain events feed the plume.

Dynamics:
  - Tide: semi-diurnal cosine with a 12.42 h period.
  - Plume: grows with rain, decays exponentially (time constant ~6 h), stronger on the ebb near estuaries.
  - Sensor faults are injected on purpose (flatline, spike, dropout) so the detector can be evaluated.

Every reading carries `true_state` (normal | event | fault:<kind>), the ground truth used to
measure the anomaly detector's precision and recall. It is never shown as a measurement.
"""
from __future__ import annotations

import datetime as dt
import math
import random
from dataclasses import dataclass, asdict

TIDE_PERIOD_H = 12.42


@dataclass
class SpotProfile:
    base_temp: float = 13.5          # Bay of Biscay surface temperature in early December (approximate)
    base_salinity: float = 35.0
    base_turbidity: float = 3.0
    estuary_influence: float = 0.3   # 0 = open beach, 1 = river mouth


PROFILES = {
    "la-barre": SpotProfile(base_temp=13.2, base_turbidity=4.0, estuary_influence=0.9),   # Adour river mouth
    "cote-des-basques": SpotProfile(base_temp=13.6, base_turbidity=3.0, estuary_influence=0.4),
    "la-graviere": SpotProfile(base_temp=13.4, base_turbidity=2.5, estuary_influence=0.2),
}


@dataclass
class Reading:
    spot_id: str
    sim_time: str
    water_temp: float | None
    salinity: float | None
    turbidity: float | None
    rain_mm: float
    true_state: str

    def to_dict(self) -> dict:
        return asdict(self)


class BuoySimulator:
    def __init__(self, spot_id: str, profile: SpotProfile | None = None, seed: int | None = None,
                 start: dt.datetime | None = None, minutes_per_tick: int = 10,
                 rain_rate: float = 0.004, fault_rate: float = 0.004, drivers=None):
        self.spot_id = spot_id
        self.p = profile or PROFILES.get(spot_id, SpotProfile())
        self.rng = random.Random(seed)
        self.t = start or dt.datetime.now(dt.timezone.utc).replace(second=0, microsecond=0)
        self.t0 = self.t
        self.minutes_per_tick = minutes_per_tick
        self.rain_rate = rain_rate
        self.fault_rate = fault_rate
        self.plume = 0.0
        self.rain_left = 0
        self.rain_intensity = 0.0
        self.drift = 0.0
        self.fault_kind: str | None = None
        self.fault_left = 0
        self.last: Reading | None = None
        self.force_next_peak = False
        self.drivers = drivers          # RealDrivers (Open-Meteo) or None for fully simulated inputs
        self.last_drivers: dict | None = None

    # ------------------------------------------------------------------ controls
    def force_overshoot(self) -> None:
        """'Simulate overshoot' button: a heavy rain burst and an immediate river plume."""
        self.plume = 1.5
        self.rain_left = 6
        self.rain_intensity = 6.0
        self.force_next_peak = True
        self.fault_kind, self.fault_left = None, 0  # make sure the peak is not hidden by a fault

    def inject_fault(self, kind: str, ticks: int | None = None) -> None:
        self.fault_kind = kind
        self.fault_left = ticks or {"flatline": 12, "spike": 1, "dropout": 3}[kind]

    # ------------------------------------------------------------------ dynamics
    def _tau_ticks(self) -> float:
        return 360 / self.minutes_per_tick  # ~6 h decay time constant

    def step(self) -> Reading:
        rng, p = self.rng, self.p
        self.t += dt.timedelta(minutes=self.minutes_per_tick)
        hours = (self.t - self.t0).total_seconds() / 3600
        tide = math.cos(2 * math.pi * hours / TIDE_PERIOD_H)        # +1 high tide, -1 low tide
        hour_of_day = self.t.hour + self.t.minute / 60
        day = math.sin(2 * math.pi * (hour_of_day - 9) / 24)        # warmest mid-afternoon

        real = self.drivers.at(self.t) if self.drivers is not None else None
        self.last_drivers = real
        if real is not None:
            # REAL inputs (Open-Meteo): rain, tide (sea level), waves, sea-surface temperature
            rain = max(0.0, real["rain_mm_h"] * self.minutes_per_tick / 60 * math.exp(rng.gauss(0, 0.1)))
            tide = real["tide"]
            wave = real["wave_height"]
            flow_extra = 0.25 * max(0.0, real["flow_ratio"] - 1.0) * p.estuary_influence
        else:
            # simulated inputs: random rain events, harmonic tide
            if self.rain_left == 0 and rng.random() < self.rain_rate:
                self.rain_left = rng.randint(6, 24)
                self.rain_intensity = rng.uniform(0.5, 3.0)
            rain = 0.0
            if self.rain_left > 0:
                rain = max(0.0, rng.gauss(self.rain_intensity, self.rain_intensity * 0.3))
                self.rain_left -= 1
            wave, flow_extra = 1.0, 0.0

        # river plume: fed by rain, exponential decay, stronger on the ebb near estuaries
        self.plume = self.plume * math.exp(-1 / self._tau_ticks()) + 0.04 * rain * (0.5 + p.estuary_influence)
        self.plume = min(self.plume, 1.5)
        ebb_boost = 1 + 0.4 * p.estuary_influence * (-tide)
        plume_eff = self.plume * ebb_boost + flow_extra
        if self.force_next_peak:
            plume_eff = max(plume_eff, 1.5)
            self.force_next_peak = False

        self.drift += rng.gauss(0, 0.002)
        low_tide = (1 - tide) / 2                                     # 0 at high tide, 1 at low tide
        base_temp = real["sst"] if real is not None and real["sst"] is not None else p.base_temp
        day_amp = 0.1 if real is not None else 0.3
        temp = base_temp + day_amp * day - 0.8 * plume_eff + self.drift + rng.gauss(0, 0.05)
        sal = (p.base_salinity - 1.2 * p.estuary_influence * low_tide - 6.0 * plume_eff
               + rng.gauss(0, 0.08))
        resuspension = 1 + 0.3 * p.estuary_influence * low_tide + 0.15 * max(0.0, wave - 1.5)
        turb = (p.base_turbidity * resuspension + 30.0 * plume_eff) \
            * math.exp(rng.gauss(0, 0.08))

        true_state = "event" if plume_eff > 0.12 else "normal"
        temp, sal, turb = round(temp, 2), round(max(sal, 0.0), 2), round(max(turb, 0.0), 2)

        # sensor faults
        if self.fault_left == 0 and rng.random() < self.fault_rate:
            self.inject_fault(rng.choice(["flatline", "spike", "dropout"]))
        if self.fault_left > 0:
            kind = self.fault_kind
            if kind == "flatline" and self.last is not None and self.last.turbidity is not None:
                temp, sal, turb = self.last.water_temp, self.last.salinity, self.last.turbidity
            elif kind == "spike":
                turb = 999.0
            elif kind == "dropout":
                temp = sal = turb = None
            true_state = f"fault:{kind}"
            self.fault_left -= 1
            if self.fault_left == 0:
                self.fault_kind = None

        reading = Reading(self.spot_id, self.t.strftime("%Y-%m-%dT%H:%M"), temp, sal, turb,
                          round(rain, 2), true_state)
        if true_state != "fault:flatline" or self.last is None:
            self.last = reading
        return reading
