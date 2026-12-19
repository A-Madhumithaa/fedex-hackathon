from __future__ import annotations

import json
from typing import Any, Dict, Optional

from fastapi import APIRouter, Query

from ..agents.base import list_agents
from ..database import get_conn

router = APIRouter(prefix="/api", tags=["agents"])


@router.get("/agents")
def get_agents() -> Dict[str, Any]:
    agents = list_agents()
    supervisor = next((a for a in agents if a["is_supervisor"]), None)
    specialists = [a for a in agents if not a["is_supervisor"]]
    with get_conn() as conn:
        runs = [dict(r) for r in conn.execute("SELECT * FROM agent_runs ORDER BY id DESC LIMIT 30").fetchall()]
    active = sum(1 for a in specialists if a["status"] in ("Active", "Investigating"))
    completed = sum(1 for a in specialists if a["status"] == "Completed")
    idle = sum(1 for a in specialists if a["status"] == "Idle")
    failed = sum(1 for a in specialists if a["status"] == "Failed")
    return {
        "supervisor": supervisor,
        "specialists": specialists,
        "all_agents": agents,
        "summary": {
            "total": len(specialists),
            "active": active,
            "completed": completed,
            "idle": idle,
            "failed": failed,
            "avg_response_ms": round(sum(a["avg_response_ms"] for a in specialists) / max(1, len(specialists)), 1),
        },
        "recent_runs": runs,
    }


@router.get("/audit")
def get_audit_trail(
    event_type: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    limit: int = Query(100, ge=10, le=300),
) -> Dict[str, Any]:
    query = "SELECT * FROM audit_events WHERE 1=1"
    params = []
    if event_type and event_type != "all":
        query += " AND event_type = ?"
        params.append(event_type)
    if severity and severity != "all":
        query += " AND severity = ?"
        params.append(severity)
    query += " ORDER BY id DESC LIMIT ?"
    params.append(limit)

    with get_conn() as conn:
        rows = conn.execute(query, params).fetchall()
        runs = [dict(r) for r in conn.execute("SELECT * FROM agent_runs ORDER BY id DESC LIMIT 20").fetchall()]

    events = []
    for r in rows:
        d = dict(r)
        d["fallback_used"] = bool(d.get("fallback_used"))
        try:
            d["metadata"] = json.loads(d["metadata"])
        except Exception:
            d["metadata"] = {}
        events.append(d)

    return {
        "events": events,
        "runs": runs,
        "summary": {
            "total": len(events),
            "retries": sum(1 for e in events if e["retries"] > 0),
            "fallbacks": sum(1 for e in events if e["fallback_used"]),
            "errors": sum(1 for e in events if e["severity"] == "Error"),
            "missing_evidence": sum(1 for e in events if e["event_type"] == "missing_evidence"),
        },
    }
