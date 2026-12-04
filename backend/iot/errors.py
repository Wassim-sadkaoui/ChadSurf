"""Central error log (Campus la Futaie challenge).

Every component calls record_error(): API exceptions, SQL/DB failures, external
API ingestion, sensor faults, the buoy engine and the React front end.
Recording an error must never crash the caller.
"""
import datetime as dt
import json
import logging
import traceback

from . import db

log = logging.getLogger("vigie")
SEVERITIES = ("info", "warning", "error", "critical")


def utcnow() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


def record_error(component: str, message: str, severity: str = "error",
                 exc: BaseException | None = None, context: dict | None = None) -> int | None:
    if severity not in SEVERITIES:
        severity = "error"
    detail = "".join(traceback.format_exception(exc)) if exc is not None else None
    log.log(logging.WARNING if severity in ("info", "warning") else logging.ERROR,
            "[%s] %s", component, message)
    try:
        return db.insert(
            "INSERT INTO error_events(created_at, component, severity, message, detail, context) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (utcnow(), component, severity, str(message)[:1000], detail,
             json.dumps(context, default=str) if context else None),
        )
    except Exception:  # the error log itself failed: keep the app alive
        log.exception("could not record error event for %s", component)
        return None


def _since(hours: float) -> str:
    t = dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=hours)
    return t.isoformat(timespec="seconds")


def list_errors(component: str | None = None, severity: str | None = None,
                since_hours: float = 72, limit: int = 200) -> list[dict]:
    sql = "SELECT * FROM error_events WHERE created_at >= ?"
    params: list = [_since(since_hours)]
    if component:
        sql += " AND component LIKE ?"
        params.append(component + "%")
    if severity:
        sql += " AND severity = ?"
        params.append(severity)
    sql += " ORDER BY id DESC LIMIT ?"
    params.append(int(limit))
    rows = db.query(sql, params)
    for r in rows:
        r["context"] = json.loads(r["context"]) if r.get("context") else None
    return rows


def error_summary(since_hours: float = 24) -> list[dict]:
    return db.query(
        "SELECT component, severity, COUNT(*) AS count, MAX(created_at) AS last_seen "
        "FROM error_events WHERE created_at >= ? GROUP BY component, severity "
        "ORDER BY last_seen DESC",
        (_since(since_hours),),
    )
