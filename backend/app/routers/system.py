from __future__ import annotations

import json
from typing import Any, Dict, List

from fastapi import APIRouter, Query

from ..config import APP_VERSION, READ_ONLY_MODE
from ..database import get_conn, load_settings, save_settings, utc_now_iso
from ..schemas import SettingsUpdateRequest, SignalIngestPayload
from ..services.monitoring_collector import collector
from ..services.anomaly_detection import detect_anomalies
from ..services.signal_ingestion import ingest_signal, list_recent_signals

router = APIRouter(prefix="/api", tags=["system"])


@router.get("/health")
def health_check() -> Dict[str, Any]:
    return {
        "status": "ok",
        "platform": "NEXORA AI",
        "version": APP_VERSION,
        "read_only_mode": READ_ONLY_MODE,
        "timestamp": utc_now_iso(),
    }


@router.get("/system/overview")
def get_overview() -> Dict[str, Any]:
    with get_conn() as conn:
        metrics_rows = conn.execute("SELECT * FROM metrics_history ORDER BY id DESC LIMIT 40").fetchall()
        metrics = [dict(r) for r in reversed(metrics_rows)]
        latest = metrics[-1] if metrics else collector.collect()

        inc_rows = conn.execute("SELECT * FROM incidents ORDER BY detected_at DESC").fetchall()
        incidents = []
        for r in inc_rows:
            d = dict(r)
            for k in ("affected_services", "symptoms", "recommended_steps", "missing_evidence", "tags"):
                try:
                    d[k] = json.loads(d[k])
                except Exception:
                    d[k] = []
            incidents.append(d)

        agents = [dict(r) for r in conn.execute("SELECT * FROM agents ORDER BY is_supervisor DESC, name ASC").fetchall()]
        logs = [dict(r) for r in conn.execute("SELECT * FROM logs ORDER BY id DESC LIMIT 20").fetchall()]
        audit_count = conn.execute("SELECT COUNT(*) as c FROM audit_events").fetchone()["c"]
        ev_count = conn.execute("SELECT COUNT(*) as c FROM evidence").fetchone()["c"]

    anomalies = detect_anomalies(latest, metrics)
    active_incidents = [i for i in incidents if i["status"] in ("Active", "Investigating")]
    critical_count = sum(1 for i in active_incidents if i["severity"] == "Critical")
    active_agents = sum(1 for a in agents if a["status"] in ("Active", "Investigating"))
    latest_rca = next((i for i in incidents if i.get("root_cause_summary")), incidents[0] if incidents else None)

    # Category distribution for donut chart
    cat_counts: Dict[str, int] = {}
    for inc in incidents:
        cat_counts[inc["category"]] = cat_counts.get(inc["category"], 0) + 1
    distribution = [{"name": k, "value": v} for k, v in sorted(cat_counts.items(), key=lambda x: x[1], reverse=True)]

    # Deterministic incident activity heatmap (12 weeks x 7 days)
    heatmap = []
    for w in range(12):
        for d in range(7):
            val = ((w * 7 + d * 3) % 5)
            if w == 11 and d >= 4:
                val = 4 if d == 6 else 3
            elif w == 10 and d == 2:
                val = 3
            heatmap.append({"week": w, "day": d, "count": val})

    return {
        "latest": latest,
        "metrics_history": metrics,
        "kpis": {
            "health_score": latest.get("health_score", 92),
            "active_incidents": len(active_incidents),
            "critical_incidents": critical_count,
            "total_incidents": len(incidents),
            "cpu": latest.get("cpu", 0),
            "memory": latest.get("memory", 0),
            "disk": latest.get("disk", 0),
            "network_in": latest.get("network_in", 0),
            "network_out": latest.get("network_out", 0),
            "active_agents": active_agents,
            "total_agents": len(agents),
            "evidence_count": ev_count,
            "audit_count": audit_count,
        },
        "anomalies": anomalies,
        "recent_incidents": incidents[:6],
        "latest_rca": latest_rca,
        "agents": agents,
        "services": collector.get_services_inventory(latest),
        "distribution": distribution,
        "heatmap": heatmap,
        "recent_logs": logs,
        "read_only_mode": READ_ONLY_MODE,
        "demo_mode": load_settings().get("demo_mode", True),
        "environment": load_settings().get("environment", "prod-us-east-1"),
    }


@router.get("/metrics")
def get_metrics(limit: int = Query(50, ge=5, le=240)) -> Dict[str, Any]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM metrics_history ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
    history = [dict(r) for r in reversed(rows)]
    latest = history[-1] if history else collector.collect()
    return {
        "latest": latest,
        "history": history,
        "anomalies": detect_anomalies(latest, history),
    }


@router.get("/processes")
def get_processes() -> Dict[str, Any]:
    return {"processes": collector.get_processes(), "read_only": True}


@router.get("/logs")
def get_logs(level: str = Query("ALL"), limit: int = Query(60, ge=5, le=200)) -> Dict[str, Any]:
    with get_conn() as conn:
        if level and level.upper() != "ALL":
            rows = conn.execute("SELECT * FROM logs WHERE UPPER(level) = ? ORDER BY id DESC LIMIT ?", (level.upper(), limit)).fetchall()
        else:
            rows = conn.execute("SELECT * FROM logs ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
        counts_rows = conn.execute("SELECT UPPER(level) as lvl, COUNT(*) as c FROM logs GROUP BY UPPER(level)").fetchall()
    counts = {r["lvl"]: r["c"] for r in counts_rows}
    logs = []
    for r in rows:
        d = dict(r)
        try:
            d["metadata"] = json.loads(d["metadata"])
        except Exception:
            d["metadata"] = {}
        logs.append(d)
    return {"logs": logs, "counts": counts}


@router.post("/ingest")
def ingest(payload: SignalIngestPayload) -> Dict[str, Any]:
    return ingest_signal(payload)


@router.get("/ingest/recent")
def recent_ingested() -> Dict[str, Any]:
    return {"signals": list_recent_signals(40)}


@router.get("/settings")
def get_settings() -> Dict[str, Any]:
    return load_settings()


@router.put("/settings")
def update_settings(req: SettingsUpdateRequest) -> Dict[str, Any]:
    current = load_settings()
    data = req.model_dump(exclude_none=True)
    for k, v in data.items():
        if isinstance(v, dict) and isinstance(current.get(k), dict):
            current[k].update(v)
        else:
            current[k] = v
    current["read_only_mode"] = True
    return save_settings(current)
