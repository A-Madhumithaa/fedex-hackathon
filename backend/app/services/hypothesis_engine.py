from __future__ import annotations

import json
import uuid
from typing import Any, Dict, List, Optional

from ..database import get_conn, utc_now_iso


def list_hypotheses(incident_id: str) -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM hypotheses WHERE incident_id = ? ORDER BY is_selected DESC, confidence DESC",
            (incident_id,),
        ).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        for k in ("supporting_evidence_ids", "contradicting_evidence_ids"):
            try:
                d[k] = json.loads(d[k])
            except Exception:
                d[k] = []
        d["is_selected"] = bool(d.get("is_selected"))
        out.append(d)
    return out


def create_hypothesis(
    incident_id: str,
    title: str,
    description: str,
    agent_id: str,
    confidence: float,
    support_score: float,
    contradict_score: float,
    supporting_evidence_ids: Optional[List[str]] = None,
    contradicting_evidence_ids: Optional[List[str]] = None,
    verification_status: str = "Pending",
    is_selected: bool = False,
    reasoning: str = "",
) -> Dict[str, Any]:
    hyp_id = f"HYP-{uuid.uuid4().hex[:5].upper()}"
    now = utc_now_iso()
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO hypotheses (
                id, incident_id, title, description, agent_id, confidence,
                support_score, contradict_score, supporting_evidence_ids,
                contradicting_evidence_ids, verification_status, is_selected,
                reasoning, created_at
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            (
                hyp_id, incident_id, title, description, agent_id,
                round(confidence, 1), round(support_score, 1), round(contradict_score, 1),
                json.dumps(supporting_evidence_ids or []),
                json.dumps(contradicting_evidence_ids or []),
                verification_status, 1 if is_selected else 0, reasoning, now,
            ),
        )
    return {
        "id": hyp_id, "incident_id": incident_id, "title": title, "description": description,
        "agent_id": agent_id, "confidence": round(confidence, 1),
        "support_score": round(support_score, 1), "contradict_score": round(contradict_score, 1),
        "supporting_evidence_ids": supporting_evidence_ids or [],
        "contradicting_evidence_ids": contradicting_evidence_ids or [],
        "verification_status": verification_status, "is_selected": is_selected,
        "reasoning": reasoning, "created_at": now,
    }


def run_tournament(incident_id: str) -> Dict[str, Any]:
    """Module 11: Evaluate competing hypotheses and select the strongest evidence-supported candidate."""
    hyps = list_hypotheses(incident_id)
    if not hyps:
        return {"winner": None, "hypotheses": []}

    ranked = sorted(
        hyps,
        key=lambda h: (h["support_score"] - h["contradict_score"] * 0.75 + len(h["supporting_evidence_ids"]) * 6.0),
        reverse=True,
    )
    winner = ranked[0]
    with get_conn() as conn:
        for idx, h in enumerate(ranked):
            is_win = 1 if idx == 0 and h["confidence"] >= 60 else 0
            status = "Verified" if (is_win and h["confidence"] >= 78) else ("Investigating" if is_win else ("Refuted" if h["contradict_score"] >= 55 else "Unlikely"))
            conn.execute(
                "UPDATE hypotheses SET is_selected = ?, verification_status = ? WHERE id = ?",
                (is_win, status, h["id"]),
            )
            h["is_selected"] = bool(is_win)
            h["verification_status"] = status

    return {"winner": winner if winner["is_selected"] else None, "hypotheses": ranked}
