from __future__ import annotations

import json
from typing import Any, Dict, List

from ..database import get_conn, utc_now_iso
from ..schemas import SignalIngestPayload
from .evidence_ledger import add_evidence

VALID_LEVELS = {"Critical": "ERROR", "High": "WARNING", "Medium": "WARNING", "Low": "INFO", "Error": "ERROR", "Warning": "WARNING", "Info": "INFO", "Success": "SUCCESS"}


def ingest_signal(payload: SignalIngestPayload) -> Dict[str, Any]:
    """Module 2: Receive, validate, normalize, persist, and log incoming monitoring signals."""
    now = payload.timestamp or utc_now_iso()
    level = VALID_LEVELS.get(payload.severity, "INFO")

    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO ingested_signals (timestamp, source, signal_type, severity, service, message, validated, payload)
            VALUES (?,?,?,?,?,?,?,?)
            """,
            (
                now, payload.source, payload.signal_type, payload.severity,
                payload.service or "unknown", payload.message, 1,
                json.dumps({"metrics": payload.metrics or {}, "metadata": payload.metadata or {}}),
            ),
        )
        sig_id = cur.lastrowid

        conn.execute(
            "INSERT INTO logs (timestamp, level, source, service, agent_id, message, metadata) VALUES (?,?,?,?,?,?,?)",
            (now, level, payload.source, payload.service or "external", None, payload.message, json.dumps(payload.metadata or {})),
        )

    evidence = None
    if payload.severity in ("Critical", "High", "Error"):
        evidence = add_evidence(
            incident_id=None,
            source=payload.source,
            source_type=payload.signal_type if payload.signal_type in ("metric", "log", "event", "api", "db", "pipeline", "change") else "event",
            title=f"Ingested {payload.severity} Signal from {payload.source}",
            description=payload.message,
            relevance=0.82 if payload.severity in ("Critical", "Error") else 0.68,
            service=payload.service,
            severity=payload.severity,
            payload=payload.metrics or payload.metadata or {},
            tags=["ingested", payload.signal_type],
        )

    return {
        "id": sig_id,
        "timestamp": now,
        "validated": True,
        "source": payload.source,
        "signal_type": payload.signal_type,
        "severity": payload.severity,
        "service": payload.service,
        "message": payload.message,
        "evidence_created": evidence["id"] if evidence else None,
    }


def list_recent_signals(limit: int = 40) -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM ingested_signals ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        try:
            d["payload"] = json.loads(d["payload"])
        except Exception:
            d["payload"] = {}
        out.append(d)
    return out
