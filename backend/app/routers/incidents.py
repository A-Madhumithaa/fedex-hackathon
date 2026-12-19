from __future__ import annotations

import json
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Query

from ..database import get_conn
from ..schemas import SimulateIncidentRequest
from ..services.evidence_ledger import list_evidence
from ..services.hypothesis_engine import list_hypotheses
from ..services.change_detector import list_changes
from ..services.incident_memory import search_incident_memory
from ..services.simulation_service import SCENARIOS, simulator

router = APIRouter(prefix="/api", tags=["incidents"])


def _deserialize_incident(row) -> Dict[str, Any]:
    d = dict(row)
    for k in ("affected_services", "symptoms", "recommended_steps", "missing_evidence", "tags"):
        try:
            d[k] = json.loads(d[k]) if isinstance(d[k], str) else d[k]
        except Exception:
            d[k] = []
    d["is_demo"] = bool(d.get("is_demo"))
    d["is_historical"] = bool(d.get("is_historical"))
    return d


@router.get("/incidents")
def list_incidents(
    severity: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
) -> Dict[str, Any]:
    query = "SELECT * FROM incidents WHERE 1=1"
    params: List[Any] = []
    if severity and severity != "all":
        query += " AND severity = ?"
        params.append(severity)
    if status and status != "all":
        query += " AND status = ?"
        params.append(status)
    if category and category != "all":
        query += " AND category = ?"
        params.append(category)
    if search:
        query += " AND (id LIKE ? OR title LIKE ? OR affected_component LIKE ? OR description LIKE ?)"
        s = f"%{search}%"
        params.extend([s, s, s, s])
    query += " ORDER BY detected_at DESC"

    with get_conn() as conn:
        rows = conn.execute(query, params).fetchall()
    items = [_deserialize_incident(r) for r in rows]
    return {"incidents": items, "count": len(items)}


@router.get("/incidents/{incident_id}")
def get_incident(incident_id: str) -> Dict[str, Any]:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM incidents WHERE id = ?", (incident_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")
        runs = [dict(r) for r in conn.execute("SELECT * FROM agent_runs WHERE incident_id = ? ORDER BY id ASC", (incident_id,)).fetchall()]
        replay = [dict(r) for r in conn.execute("SELECT * FROM replay_events WHERE incident_id = ? ORDER BY step_index ASC", (incident_id,)).fetchall()]

    inc = _deserialize_incident(row)
    return {
        "incident": inc,
        "evidence": list_evidence(incident_id=incident_id),
        "hypotheses": list_hypotheses(incident_id),
        "agent_runs": runs,
        "timeline": replay,
    }


@router.get("/replay/{incident_id}")
def get_replay(incident_id: str) -> Dict[str, Any]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM replay_events WHERE incident_id = ? ORDER BY step_index ASC", (incident_id,)
        ).fetchall()
        runs = [dict(r) for r in conn.execute("SELECT * FROM agent_runs WHERE incident_id = ? ORDER BY id ASC", (incident_id,)).fetchall()]
    events = []
    for r in rows:
        d = dict(r)
        try:
            d["metadata"] = json.loads(d["metadata"])
        except Exception:
            d["metadata"] = {}
        events.append(d)
    return {
        "incident_id": incident_id,
        "lanes": ["Incident", "Agents", "Evidence", "Hypotheses", "Verification", "Diagnosis"],
        "events": events,
        "agent_runs": runs,
    }


@router.get("/changes")
def get_changes(change_type: str = Query("all"), service: Optional[str] = Query(None)) -> Dict[str, Any]:
    return list_changes(change_type=change_type, service=service)


@router.get("/memory")
def get_memory(incident_id: str = Query("INC-1042"), search: Optional[str] = Query(None)) -> Dict[str, Any]:
    return search_incident_memory(target_incident_id=incident_id, query=search)


@router.get("/simulate/scenarios")
def list_scenarios() -> Dict[str, Any]:
    return {
        "running": simulator.running,
        "stage": simulator.stage,
        "current_incident_id": simulator.current_incident_id,
        "scenarios": [
            {"key": k, "title": v["title"], "category": v["category"], "severity": v["severity"], "service": v["service"]}
            for k, v in SCENARIOS.items()
        ],
    }
