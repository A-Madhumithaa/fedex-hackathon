from __future__ import annotations

import json
from typing import Any, Dict, List, Optional

from ..database import get_conn


def _tokenize(text: str) -> set[str]:
    stop = {"the", "and", "for", "with", "from", "that", "this", "after", "was", "are", "into", "over", "to", "of", "in", "on"}
    words = [w.strip(".,:;()[]{}-/").lower() for w in text.split()]
    return {w for w in words if len(w) > 2 and w not in stop}


def search_incident_memory(target_incident_id: str = "INC-1042", query: Optional[str] = None) -> Dict[str, Any]:
    """Module 14: Search Incident Memory and compute similarity scores against historical incidents."""
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM incidents ORDER BY detected_at DESC").fetchall()

    all_inc = []
    for r in rows:
        d = dict(r)
        for k in ("affected_services", "symptoms", "recommended_steps", "missing_evidence", "tags"):
            try:
                d[k] = json.loads(d[k])
            except Exception:
                d[k] = []
        all_inc.append(d)

    target = next((i for i in all_inc if i["id"] == target_incident_id), all_inc[0] if all_inc else None)
    if not target:
        return {"target": None, "matches": []}

    target_tokens = _tokenize(f"{target['title']} {target['description']} {target['category']} {' '.join(target['tags'])}")
    matches: List[Dict[str, Any]] = []

    for inc in all_inc:
        if inc["id"] == target["id"]:
            continue
        if query:
            hay = f"{inc['id']} {inc['title']} {inc['category']} {inc['root_cause_summary'] or ''} {' '.join(inc['tags'])}".lower()
            if query.lower() not in hay:
                continue
        tokens = _tokenize(f"{inc['title']} {inc['description']} {inc['category']} {' '.join(inc['tags'])}")
        union = len(target_tokens | tokens) or 1
        jaccard = len(target_tokens & tokens) / union
        cat_bonus = 0.34 if inc["category"] == target["category"] else 0.0
        tag_overlap = set(inc["tags"]) & set(target["tags"])
        tag_bonus = min(0.28, len(tag_overlap) * 0.12)
        similarity = round(min(96.0, max(18.0, (jaccard * 58.0 + cat_bonus * 100 + tag_bonus * 100))), 1)
        matches.append({
            **inc,
            "similarity_pct": similarity,
            "shared_tags": sorted(tag_overlap),
        })

    matches.sort(key=lambda x: x["similarity_pct"], reverse=True)
    return {"target": target, "matches": matches}
