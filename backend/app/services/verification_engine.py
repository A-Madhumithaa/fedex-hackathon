from __future__ import annotations

from typing import Any, Dict, List

from .confidence_engine import compute_confidence
from .evidence_ledger import list_evidence
from .hypothesis_engine import list_hypotheses


def verify_incident(incident_id: str, missing_evidence: List[str] | None = None) -> Dict[str, Any]:
    """Module 10: Cross-verify leading hypothesis against raw evidence ledger."""
    ev = list_evidence(incident_id=incident_id)
    hyps = list_hypotheses(incident_id)
    missing = missing_evidence if missing_evidence is not None else []

    if not ev:
        missing = missing + ["No raw evidence records collected yet"]

    ev_map = {e["id"]: e for e in ev}
    top = next((h for h in hyps if h["is_selected"]), hyps[0] if hyps else None)
    if not top:
        return {
            "verified": False,
            "status": "Unverified",
            "confidence_score": 25.0,
            "explanation": "No hypotheses available for verification. Insufficient data to declare a root cause.",
            "missing_evidence": missing,
        }

    sup_ids = top.get("supporting_evidence_ids", [])
    con_ids = top.get("contradicting_evidence_ids", [])
    relevances = [ev_map[i]["relevance"] for i in sup_ids if i in ev_map]
    avg_rel = sum(relevances) / len(relevances) if relevances else 0.65

    result = compute_confidence(
        supporting_count=len(sup_ids),
        contradicting_count=len(con_ids),
        avg_relevance=avg_rel,
        missing_evidence=missing,
        agent_agreement_ratio=0.9 if len(hyps) > 1 and con_ids == [] else 0.72,
    )
    return {
        "verified": result["verdict"] == "Verified",
        "status": result["verdict"],
        "selected_hypothesis_id": top["id"],
        "selected_hypothesis_title": top["title"],
        "supporting_count": len(sup_ids),
        "contradicting_count": len(con_ids),
        "missing_evidence": missing,
        **result,
    }
