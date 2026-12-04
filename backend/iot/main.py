from __future__ import annotations

import asyncio
import json
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse, StreamingResponse

from . import config, db, errors, ingestion, spots
from .buoy.detector import THRESHOLDS, evaluate
from .buoy.engine import BuoyEngine
engine: BuoyEngine | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global engine
    db.open_pool()
    spots.seed_spots()
    minutes = config.SIM_MINUTES_PER_TICK if config.BUOY_MODE == "replay" else config.TICK_SECONDS / 60
    engine = BuoyEngine(config.DEMO_SPOTS, minutes_per_tick=minutes, mode=config.BUOY_MODE)
    task = asyncio.create_task(engine.run(config.TICK_SECONDS)) if config.ENABLE_SIMULATOR else None
    try:
        yield
    finally:
        if task:
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)
        db.close_pool()


app = FastAPI(title="Vigie Spot API", version="0.1.0", lifespan=lifespan)



@app.middleware("http")
async def error_log_middleware(request: Request, call_next):
    """Any unhandled exception is written to error_events (component api or db) and returns its id."""
    try:
        return await call_next(request)
    except Exception as exc:
        component = "db" if db.is_db_error(exc) else "api"
        error_id = errors.record_error(component, f"{request.method} {request.url.path}: {exc}", "error", exc,
                                       {"query": str(request.url.query)})
        return JSONResponse(status_code=500, content={"detail": "Erreur interne", "error_id": error_id})


def _require_spot(spot_id: str) -> dict:
    spot = spots.get_spot(spot_id)
    if spot is None:
        raise HTTPException(status_code=404, detail=f"Spot inconnu : {spot_id}")
    return spot


def _require_buoy(spot_id: str) -> None:
    if engine is None or spot_id not in engine.sims:
        raise HTTPException(status_code=404, detail=f"Pas de bouée sur le spot : {spot_id}")


# ------------------------------------------------------------------ health & spots

@app.get("/api/health")
def health():
    return {"status": "ok", "time": errors.utcnow(), "database": "postgresql",
            "simulator": config.ENABLE_SIMULATOR, "buoy_mode": config.BUOY_MODE,
            "buoys": list(engine.sims) if engine else []}


@app.get("/api/spots")
def list_spots():
    return spots.list_spots()


@app.get("/api/spots/{spot_id}")
def get_spot(spot_id: str):
    return _require_spot(spot_id)


@app.get("/api/spots/{spot_id}/conditions")
def get_conditions(spot_id: str, hours_back: int = Query(24, ge=0, le=168),
                   hours_ahead: int = Query(72, ge=0, le=168)):
    _require_spot(spot_id)
    return ingestion.get_conditions_cached(spot_id, hours_back, hours_ahead)


@app.post("/api/admin/ingest")
def run_ingestion(demo_only: bool = True, past_days: int = Query(3, ge=0, le=92)):
    """past_days=92 caches three months of REAL Open-Meteo history (used by the models and the dashboard)."""
    return ingestion.ingest_all(only_demo=demo_only, past_days=past_days)


# ------------------------------------------------------------------ buoys (myDiL)

@app.get("/api/buoys")
def list_buoys():
    out = []
    for sid in (engine.sims if engine else []):
        spot = spots.get_spot(sid) or {"id": sid, "name": sid}
        latest = db.query_one("SELECT * FROM sensor_readings WHERE spot_id = ? ORDER BY id DESC LIMIT 1", (sid,))
        out.append({"spot_id": sid, "name": spot["name"], "town": spot.get("town"), "latest": latest,
                    "alert_open": engine.alerts.has_open(sid), "drivers": engine.drivers_status(sid)})
    return out


@app.get("/api/buoys/thresholds")
def buoy_thresholds():
    return THRESHOLDS


@app.get("/api/buoys/{spot_id}/readings")
def buoy_readings(spot_id: str, limit: int = Query(150, ge=1, le=2000)):
    _require_buoy(spot_id)
    rows = db.query(
        "SELECT id, sim_time, water_temp, salinity, turbidity, rain_mm, label, score, explanation "
        "FROM sensor_readings WHERE spot_id = ? ORDER BY id DESC LIMIT ?", (spot_id, limit))
    return list(reversed(rows))


@app.get("/api/buoys/{spot_id}/metrics")
def buoy_detector_metrics(spot_id: str, last: int = Query(2000, ge=10, le=20000)):
    """Detector precision / recall against the simulator's ground truth (shown on the model card)."""
    _require_buoy(spot_id)
    rows = db.query("SELECT label, true_state FROM sensor_readings WHERE spot_id = ? ORDER BY id DESC LIMIT ?",
                    (spot_id, last))
    return evaluate(rows)


@app.get("/api/buoys/{spot_id}/stream")
async def buoy_stream(spot_id: str, request: Request):
    """Server-Sent Events: one message per new reading. Use spot_id=all for every buoy."""
    if spot_id != "all":
        _require_buoy(spot_id)
    queue = engine.subscribe()

    async def events():
        try:
            yield "retry: 3000\n\n"
            while True:
                if await request.is_disconnected():
                    break
                try:
                    payload = await asyncio.wait_for(queue.get(), timeout=15)
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
                    continue
                if spot_id != "all" and payload["spot_id"] != spot_id:
                    continue
                yield f"data: {json.dumps(payload)}\n\n"
        finally:
            engine.unsubscribe(queue)

    return StreamingResponse(events(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.post("/api/buoys/{spot_id}/simulate-overshoot")
async def simulate_overshoot(spot_id: str):
    """myDiL requirement: trigger the threshold reaction immediately."""
    _require_buoy(spot_id)
    payload = await asyncio.to_thread(engine.force_overshoot, spot_id)
    engine.publish(payload)
    return payload


@app.post("/api/buoys/{spot_id}/inject-fault")
async def inject_fault(spot_id: str, kind: str = Query("flatline", pattern="^(flatline|spike|dropout)$")):
    """Demo helper: show that a sensor fault goes to the error log, not to a public alert."""
    _require_buoy(spot_id)
    with engine.lock:
        engine.sims[spot_id].inject_fault(kind)
    return {"spot_id": spot_id, "fault": kind}


@app.get("/api/alerts")
def list_alerts(spot_id: str | None = None, active_only: bool = False, limit: int = Query(50, ge=1, le=500)):
    sql = "SELECT * FROM alerts WHERE 1 = 1"
    params: list = []
    if spot_id:
        sql += " AND spot_id = ?"
        params.append(spot_id)
    if active_only:
        sql += " AND closed_at IS NULL"
    sql += " ORDER BY id DESC LIMIT ?"
    params.append(limit)
    return db.query(sql, params)
