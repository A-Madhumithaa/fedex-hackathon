from __future__ import annotations

import json
import uuid
from typing import Any, Dict, List, Optional

from ..database import get_conn, utc_now_iso


def add_evidence(
    incident_id: Optional[str],
    source: str,
    source_type: str,
    title: str,
    description: str,
    relevance: float = 0.75,
    agent_id: Optional[str] = None,
    service: Optional[str] = None,
    severity: str = "Info",
    payload: Optional[Dict[str, Any]] = None,
    tags: Optional[List[str]] = None,
    evidence_id: Optional[str] = None,
) -> Dict[str, Any]:
    ev_id = evidence_id or f"EV-{uuid.uuid4().hex[:6].upper()}"
    now = utc_now_iso()
    rel = round(max(0.0, min(1.0, float(relevance))), 2)
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO evidence (
                id, incident_id, timestamp, source, source_type, title, description,
                relevance, agent_id, service, severity, payload, tags
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            (
                ev_id, incident_id, now, source, source_type, title, description,
                rel, agent_id, service, severity,
                json.dumps(payload or {}), json.dumps(tags or []),
            ),
        )
    return {
        "id": ev_id,
        "incident_id": incident_id,
        "timestamp": now,
        "source": source,
        "source_type": source_type,
        "title": title,
        "description": description,
        "relevance": rel,
        "agent_id": agent_id,
        "service": service,
        "severity": severity,
        "payload": payload or {},
        "tags": tags or [],
    }


def list_evidence(
    incident_id: Optional[str] = None,
    source_type: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = 200,
) -> List[Dict[str, Any]]:
    query = "SELECT * FROM evidence WHERE 1=1"
    params: List[Any] = []
    if incident_id:
        query += " AND incident_id = ?"
        params.append(incident_id)
    if source_type and source_type != "all":
        query += " AND source_type = ?"
        params.append(source_type)
    if search:
        query += " AND (title LIKE ? OR description LIKE ? OR source LIKE ? OR service LIKE ?)"
        s = f"%{search}%"
        params.extend([s, s, s, s])
    query += " ORDER BY timestamp DESC LIMIT ?"
    params.append(limit)

    with get_conn() as conn:
        rows = conn.execute(query, params).fetchall()
    return [_deserialize(r) for r in rows]


def _deserialize(row) -> Dict[str, Any]:
    d = dict(row)
    for k, default in [("payload", {}), ("tags", [])]:
        try:
            d[k] = json.loads(d[k]) if isinstance(d[k], str) else d[k]
        except Exception:
            d[k] = default
    return d
