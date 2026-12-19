from __future__ import annotations

import asyncio
import json
from typing import Any, Awaitable, Callable, Dict, Optional, Tuple

from ..config import APPROVED_READ_ONLY_FALLBACKS
from ..database import get_conn, load_settings, utc_now_iso


def record_audit_event(
    event_type: str,
    severity: str,
    component: str,
    message: str,
    agent_id: Optional[str] = None,
    incident_id: Optional[str] = None,
    retries: int = 0,
    fallback_used: bool = False,
    fallback_detail: Optional[str] = None,
    duration_ms: float = 0.0,
    status: str = "Recorded",
    metadata: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    now = utc_now_iso()
    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO audit_events (
                timestamp, event_type, severity, agent_id, incident_id, component,
                message, retries, fallback_used, fallback_detail, duration_ms, status, metadata
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            (
                now, event_type, severity, agent_id, incident_id, component,
                message, retries, 1 if fallback_used else 0, fallback_detail,
                round(duration_ms, 1), status, json.dumps(metadata or {}),
            ),
        )
        row_id = cur.lastrowid
    return {
        "id": row_id,
        "timestamp": now,
        "event_type": event_type,
        "severity": severity,
        "agent_id": agent_id,
        "incident_id": incident_id,
        "component": component,
        "message": message,
        "retries": retries,
        "fallback_used": fallback_used,
        "fallback_detail": fallback_detail,
        "duration_ms": round(duration_ms, 1),
        "status": status,
    }


async def run_with_bounded_retry(
    fn: Callable[[], Awaitable[Any]],
    agent_id: str,
    component: str,
    incident_id: Optional[str] = None,
    fallback_fn: Optional[Callable[[], Any]] = None,
    timeout_sec: Optional[float] = None,
    max_retries: Optional[int] = None,
) -> Tuple[Any, int, bool]:
    """Execute an async read-only task with strict bounded retry, timeout, and approved fallback.
    Never allows unlimited retries.
    """
    settings = load_settings()
    ft = settings.get("fault_tolerance", {})
    t_out = float(timeout_sec if timeout_sec is not None else ft.get("agent_timeout_sec", 5.0))
    retries_limit = min(int(max_retries if max_retries is not None else ft.get("max_retries", 2)), 3)
    backoff = float(ft.get("retry_backoff_sec", 0.4))
    enable_fb = bool(ft.get("enable_read_only_fallbacks", True))

    attempt = 0
    last_err: Optional[Exception] = None
    loop = asyncio.get_running_loop()
    start = loop.time()

    while attempt <= retries_limit:
        try:
            result = await asyncio.wait_for(fn(), timeout=t_out)
            if attempt > 0:
                record_audit_event(
                    event_type="retry",
                    severity="Warning",
                    component=component,
                    message=f"Succeeded after {attempt}/{retries_limit} bounded retry attempt(s).",
                    agent_id=agent_id,
                    incident_id=incident_id,
                    retries=attempt,
                    duration_ms=(loop.time() - start) * 1000,
                    status="Recovered",
                )
            return result, attempt, False
        except asyncio.TimeoutError as exc:
            last_err = exc
            record_audit_event(
                event_type="agent_timeout",
                severity="Warning",
                component=component,
                message=f"Timeout after {t_out:.1f}s on attempt {attempt + 1}/{retries_limit + 1}.",
                agent_id=agent_id,
                incident_id=incident_id,
                retries=attempt,
                duration_ms=(loop.time() - start) * 1000,
                status="Retrying" if attempt < retries_limit else "Timed Out",
            )
        except Exception as exc:
            last_err = exc
            record_audit_event(
                event_type="tool_failure",
                severity="Error",
                component=component,
                message=f"Execution failure ({type(exc).__name__}): {exc}",
                agent_id=agent_id,
                incident_id=incident_id,
                retries=attempt,
                duration_ms=(loop.time() - start) * 1000,
                status="Retrying" if attempt < retries_limit else "Failed",
            )
        attempt += 1
        if attempt <= retries_limit:
            await asyncio.sleep(backoff * attempt)

    if enable_fb and fallback_fn is not None:
        fb_desc = APPROVED_READ_ONLY_FALLBACKS.get(agent_id, "Approved read-only cached fallback")
        fb_res = fallback_fn()
        record_audit_event(
            event_type="fallback",
            severity="Warning",
            component=component,
            message=f"Bounded retries exhausted ({retries_limit}/{retries_limit}); activated read-only fallback.",
            agent_id=agent_id,
            incident_id=incident_id,
            retries=retries_limit,
            fallback_used=True,
            fallback_detail=fb_desc,
            duration_ms=(loop.time() - start) * 1000,
            status="Fallback Active",
        )
        return fb_res, retries_limit, True

    raise RuntimeError(f"Agent {agent_id} failed after {retries_limit} retries: {last_err}")
