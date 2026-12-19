from __future__ import annotations

import json
from typing import Any, Dict, Optional

from fastapi import APIRouter, HTTPException, Query

from ..database import get_conn
from ..services.evidence_ledger import list_evidence
from ..services.hypothesis_engine import list_hypotheses
from ..services.verification_engine import verify_incident
from ..services.causal_engine import build_causal_graph
from ..services.predictive_engine import generate_predictions

router = APIRouter(prefix="/api", tags=["analysis"])


@router.get("/rca/{incident_id}")
def get_rca_workspace(incident_id: str) -> Dict[str, Any]:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM incidents WHERE id = ?", (incident_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"Incident {incident_id} not found")
        runs = [dict(r) for r in conn.execute("SELECT * FROM agent_runs WHERE incident_id = ? ORDER BY id ASC", (incident_id,)).fetchall()]
    inc = dict(row)
    for k in ("affected_services", "symptoms", "recommended_steps", "missing_evidence", "tags"):
        try:
            inc[k] = json.loads(inc[k])
        except Exception:
            inc[k] = []

    evidence = list_evidence(incident_id=incident_id)
    hypotheses = list_hypotheses(incident_id)
    verification = verify_incident(incident_id, inc.get("missing_evidence", []))
    graph = build_causal_graph(incident_id)

    steps = [
        {"key": "detect", "label": "Detect", "status": "completed", "detail": inc["category"]},
        {"key": "classify", "label": "Classify", "status": "completed", "detail": inc["severity"]},
        {"key": "assign", "label": "Assign", "status": "completed", "detail": f"{len(runs) or 5} agents"},
        {"key": "investigate", "label": "Investigate", "status": "completed", "detail": f"{len(evidence)} evidence"},
        {"key": "verify", "label": "Verify", "status": "completed" if verification["verified"] else "active", "detail": f"{verification['confidence_score']}%"},
        {"key": "conclude", "label": "Conclude", "status": "completed" if inc.get("root_cause_summary") else "pending", "detail": inc["root_cause_status"]},
    ]

    return {
        "incident": inc,
        "steps": steps,
        "evidence": evidence,
        "hypotheses": hypotheses,
        "verification": verification,
        "agent_runs": runs,
        "causal_graph": graph,
    }


@router.get("/evidence")
def get_evidence(
    incident_id: Optional[str] = Query(None),
    source_type: str = Query("all"),
    search: Optional[str] = Query(None),
) -> Dict[str, Any]:
    items = list_evidence(incident_id=incident_id, source_type=source_type, search=search)
    by_type: Dict[str, int] = {}
    for e in items:
        by_type[e["source_type"]] = by_type.get(e["source_type"], 0) + 1
    return {"evidence": items, "count": len(items), "by_type": by_type}


@router.get("/causal-graph")
def get_causal_graph(incident_id: str = Query("INC-1042")) -> Dict[str, Any]:
    return build_causal_graph(incident_id)


@router.get("/predictions")
def get_predictions() -> Dict[str, Any]:
    return generate_predictions()
