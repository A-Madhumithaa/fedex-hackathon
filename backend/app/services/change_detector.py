from __future__ import annotations

import json
from typing import Any, Dict, List, Optional

from ..database import get_conn


def list_changes(change_type: Optional[str] = None, service: Optional[str] = None) -> Dict[str, Any]:
    """Module 13: What Changed Detector with transparent unavailability metadata."""
    query = "SELECT * FROM changes WHERE 1=1"
    params: List[Any] = []
    if change_type and change_type != "all":
        query += " AND change_type = ?"
        params.append(change_type)
    if service:
        query += " AND service LIKE ?"
        params.append(f"%{service}%")
    query += " ORDER BY timestamp DESC"

    with get_conn() as conn:
        rows = conn.execute(query, params).fetchall()
    items = []
    for r in rows:
        d = dict(r)
        try:
            d["metadata"] = json.loads(d["metadata"])
        except Exception:
            d["metadata"] = {}
        items.append(d)

    return {
        "history_available": len(items) > 0,
        "source_note": "Read-only deployment, config, API, schema & service change stream (demo telemetry enabled).",
        "count": len(items),
        "changes": items,
    }
