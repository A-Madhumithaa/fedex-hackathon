from __future__ import annotations

import json
import time
from typing import Any, Dict, List, Optional

from ..database import get_conn, utc_now_iso
from ..services.fault_tolerance import run_with_bounded_retry


def update_agent_state(
    agent_id: str,
    status: Optional[str] = None,
    progress: Optional[int] = None,
    current_task: Optional[str] = None,
    latest_finding: Optional[str] = None,
    load_pct: Optional[float] = None,
    response_ms: Optional[float] = None,
    succeeded: bool = False,
    failed: bool = False,
) -> Dict[str, Any]:
    now = utc_now_iso()
    sets = ["last_activity = ?"]
    params: List[Any] = [now]

    if status is not None:
        sets.append("status = ?")
        params.append(status)
    if progress is not None:
        sets.append("progress = ?")
        params.append(max(0, min(100, int(progress))))
    if current_task is not None:
        sets.append("current_task = ?")
        params.append(current_task)
    if latest_finding is not None:
        sets.append("latest_finding = ?")
        params.append(latest_finding)
    if load_pct is not None:
        sets.append("load_pct = ?")
        params.append(round(max(5.0, min(99.0, float(load_pct))), 1))
    if response_ms is not None:
        sets.append("avg_response_ms = ROUND((avg_response_ms * 0.7) + (? * 0.3), 1)")
        params.append(float(response_ms))
    if succeeded:
        sets.append("last_success_at = ?")
        params.append(now)
        sets.append("total_runs = total_runs + 1")
    if failed:
        sets.append("failure_count = failure_count + 1")
        sets.append("total_runs = total_runs + 1")

    params.append(agent_id)
    with get_conn() as conn:
        conn.execute(f"UPDATE agents SET {', '.join(sets)} WHERE id = ?", params)
        row = conn.execute("SELECT * FROM agents WHERE id = ?", (agent_id,)).fetchone()
    return dict(row) if row else {}


def list_agents() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM agents ORDER BY is_supervisor DESC, name ASC").fetchall()
    return [dict(r) for r in rows]


def get_agent(agent_id: str) -> Optional[Dict[str, Any]]:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM agents WHERE id = ?", (agent_id,)).fetchone()
    return dict(row) if row else None


class BaseAgent:
    """Base read-only diagnostic agent with health tracking, bounded retry, and fallback support."""

    agent_id: str = "base"
    display_name: str = "Base Agent"
    role: str = "Diagnostics"

    async def execute(self, incident_id: str, context: Dict[str, Any]) -> Dict[str, Any]:
        started = utc_now_iso()
        t0 = time.perf_counter()
        update_agent_state(
            self.agent_id,
            status="Investigating",
            progress=35,
            current_task=f"Analyzing {context.get('target_service', 'system')} for {incident_id}",
            load_pct=78.0,
        )

        async def _task():
            return await self.investigate(incident_id, context)

        def _fallback():
            return {
                "finding": f"Read-only fallback summary produced for {incident_id} using cached baseline telemetry.",
                "confidence": 52.0,
                "evidence_ids": [],
                "used_fallback": True,
            }

        result, retries, used_fallback = await run_with_bounded_retry(
            _task,
            agent_id=self.agent_id,
            component=self.agent_id,
            incident_id=incident_id,
            fallback_fn=_fallback,
        )
        duration_ms = (time.perf_counter() - t0) * 1000
        completed = utc_now_iso()

        update_agent_state(
            self.agent_id,
            status="Completed",
            progress=100,
            current_task=f"Completed investigation for {incident_id}",
            latest_finding=result.get("finding", "Analysis complete"),
            load_pct=42.0,
            response_ms=max(45.0, duration_ms),
            succeeded=True,
        )

        with get_conn() as conn:
            conn.execute(
                """
                INSERT INTO agent_runs (
                    incident_id, agent_id, task, status, started_at, completed_at,
                    duration_ms, retries, used_fallback, finding, confidence, metadata
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                (
                    incident_id, self.agent_id,
                    f"Investigate {incident_id}",
                    "Fallback" if used_fallback else "Completed",
                    started, completed, round(duration_ms, 1),
                    retries, 1 if used_fallback else 0,
                    result.get("finding", ""),
                    float(result.get("confidence", 70.0)),
                    json.dumps(result),
                ),
            )

        return {**result, "agent_id": self.agent_id, "duration_ms": round(duration_ms, 1), "retries": retries, "used_fallback": used_fallback}

    async def investigate(self, incident_id: str, context: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError
