"""Anomaly detection for the buoy stream.

Separates three situations, because they call for different actions:
  - sensor fault   -> technical ticket (error log), no public alert
  - environmental  -> public alert, spot turns red
  - normal

Method (explainable, no training needed):
  1. Fault rules: missing values, physically impossible values, flatline (N identical readings).
  2. Robust z-score against a rolling baseline of *normal* readings (median / MAD, 12 h window).
     Turbidity up AND salinity down = river-plume signature.
  3. Absolute thresholds, so a long event is still flagged after the baseline adapts.
"""
from __future__ import annotations

import statistics
from collections import deque
from dataclasses import dataclass

from .simulator import Reading

THRESHOLDS = {
    "turbidity": {"warning": 25.0, "critical": 45.0, "direction": "above", "unit": "NTU", "label": "Turbidity"},
    "salinity": {"warning": 30.0, "critical": 25.0, "direction": "below", "unit": "PSU", "label": "Salinity"},
}
PHYSICAL_RANGES = {"water_temp": (-2.0, 35.0), "salinity": (0.0, 42.0), "turbidity": (0.0, 400.0)}
MAD_FLOOR = {"turbidity": 0.5, "salinity": 0.15, "water_temp": 0.05}


@dataclass
class Detection:
    label: str          # normal | event:plume | event:turbidity | event:threshold | fault:dropout | fault:range | fault:flatline
    score: float        # 0..1
    explanation: str

    @property
    def kind(self) -> str:
        return self.label.split(":")[0]


def breach_level(metric: str, value: float | None) -> str | None:
    if value is None:
        return None
    th = THRESHOLDS[metric]
    if th["direction"] == "above":
        if value > th["critical"]:
            return "critical"
        if value > th["warning"]:
            return "warning"
    else:
        if value < th["critical"]:
            return "critical"
        if value < th["warning"]:
            return "warning"
    return None


class Detector:
    def __init__(self, window: int = 72, flat_n: int = 6, z_event: float = 4.0, min_history: int = 12):
        self.window = window
        self.flat_n = flat_n
        self.z_event = z_event
        self.min_history = min_history
        self.baseline = {m: deque(maxlen=window) for m in ("turbidity", "salinity", "water_temp")}
        self.recent = deque(maxlen=flat_n)

    def robust_z(self, metric: str, x: float) -> float:
        hist = self.baseline[metric]
        if len(hist) < self.min_history:
            return 0.0
        med = statistics.median(hist)
        mad = statistics.median(abs(v - med) for v in hist)
        mad = max(mad, MAD_FLOOR[metric])
        return 0.6745 * (x - med) / mad

    def update(self, r: Reading) -> Detection:
        values = {"water_temp": r.water_temp, "salinity": r.salinity, "turbidity": r.turbidity}

        missing = [m for m, v in values.items() if v is None]
        if missing:
            return Detection("fault:dropout", 1.0, f"Sensor not responding: no reading for {', '.join(missing)}.")

        out = [m for m, v in values.items() if not PHYSICAL_RANGES[m][0] <= v <= PHYSICAL_RANGES[m][1]]
        if out:
            m = out[0]
            return Detection("fault:range", 1.0,
                             f"Reading outside the sensor range ({m} = {values[m]}). Likely sensor fault; no public alert.")

        self.recent.append((r.turbidity, r.salinity, r.water_temp))
        if len(self.recent) == self.flat_n and len(set(self.recent)) == 1:
            return Detection("fault:flatline", 0.9,
                             f"{self.flat_n} identical readings in a row. The sensor may be stuck.")

        z_t = self.robust_z("turbidity", r.turbidity)
        z_s = self.robust_z("salinity", r.salinity)
        level_t = breach_level("turbidity", r.turbidity)
        level_s = breach_level("salinity", r.salinity)

        if z_t > self.z_event and z_s < -2.0:
            det = Detection("event:plume", min(1.0, z_t / 20),
                            f"Turbidity reached {r.turbidity} NTU (z = {z_t:.1f}) while salinity fell (z = {z_s:.1f}). This pattern suggests a freshwater plume from rain or river runoff.")
        elif z_t > self.z_event:
            det = Detection("event:turbidity", min(1.0, z_t / 25),
                            f"Unusually high turbidity ({r.turbidity} NTU, z = {z_t:.1f}) without a drop in salinity. Swell may have stirred up sediment, or there may be a local discharge.")
        elif level_t or level_s:
            det = Detection("event:threshold", 0.6,
                            f"Readings remain outside the threshold: turbidity {r.turbidity} NTU, salinity {r.salinity} PSU.")
        else:
            det = Detection("normal", 0.0, "Readings are within the usual range.")

        if det.label == "normal" or len(self.baseline["turbidity"]) < self.min_history:
            for m in ("turbidity", "salinity", "water_temp"):
                self.baseline[m].append(values[m])
        return det


def outcome_class(state_or_label: str | None) -> str:
    if not state_or_label:
        return "normal"
    if state_or_label.startswith("fault"):
        return "fault"
    if state_or_label.startswith("event"):
        return "event"
    return "normal"


def evaluate(rows: list[dict]) -> dict:
    """Precision / recall of detector labels against the simulator's ground truth."""
    classes = ("normal", "event", "fault")
    confusion = {t: {p: 0 for p in classes} for t in classes}
    for r in rows:
        if not r.get("true_state") or not r.get("label"):
            continue
        confusion[outcome_class(r["true_state"])][outcome_class(r["label"])] += 1
    metrics = {}
    for c in classes:
        tp = confusion[c][c]
        fp = sum(confusion[t][c] for t in classes if t != c)
        fn = sum(confusion[c][p] for p in classes if p != c)
        precision = tp / (tp + fp) if tp + fp else None
        recall = tp / (tp + fn) if tp + fn else None
        f1 = (2 * precision * recall / (precision + recall)) if precision and recall else None
        metrics[c] = {"precision": precision, "recall": recall, "f1": f1, "support": tp + fn}
    return {"n": sum(sum(v.values()) for v in confusion.values()), "confusion": confusion, "metrics": metrics}
