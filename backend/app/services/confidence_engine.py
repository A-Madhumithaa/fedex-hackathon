from __future__ import annotations

from typing import Any, Dict, List


def compute_confidence(
    supporting_count: int,
    contradicting_count: int,
    avg_relevance: float,
    missing_evidence: List[str],
    agent_agreement_ratio: float = 0.85,
) -> Dict[str, Any]:
    """Module 10: Transparent confidence engine. Never treats unverified guesses as confirmed root causes."""
    base = 35.0
    evidence_boost = min(38.0, supporting_count * 7.2) * max(0.5, avg_relevance)
    agreement_boost = agent_agreement_ratio * 22.0
    contradiction_penalty = contradicting_count * 14.0
    missing_penalty = min(15.0, len(missing_evidence) * 4.5)

    score = max(12.0, min(97.0, base + evidence_boost + agreement_boost - contradiction_penalty - missing_penalty))
    score = round(score, 1)

    if score >= 82 and contradicting_count == 0:
        tier = "High Reliability (Verified)"
        verdict = "Verified"
    elif score >= 65:
        tier = "Moderate Confidence (Corroborated)"
        verdict = "In Progress"
    else:
        tier = "Low Confidence (Unverified — more evidence required)"
        verdict = "Unverified"

    explanation = (
        f"Score derived from {supporting_count} supporting evidence record(s) "
        f"(avg relevance {avg_relevance:.2f}), {contradicting_count} contradicting signal(s), "
        f"{int(agent_agreement_ratio * 100)}% agent consensus, and {len(missing_evidence)} missing evidence gap(s)."
    )

    return {
        "confidence_score": score,
        "reliability_tier": tier,
        "verdict": verdict,
        "explanation": explanation,
        "factors": {
            "base": base,
            "evidence_boost": round(evidence_boost, 1),
            "agreement_boost": round(agreement_boost, 1),
            "contradiction_penalty": round(contradiction_penalty, 1),
            "missing_penalty": round(missing_penalty, 1),
        },
    }
