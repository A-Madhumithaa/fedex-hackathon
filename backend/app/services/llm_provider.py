from __future__ import annotations

import json
from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional

from ..database import get_conn, load_settings
from .evidence_ledger import list_evidence
from .incident_memory import search_incident_memory


class BaseLLMProvider(ABC):
    """Provider-independent LLM interface so external APIs (OpenAI, Anthropic, Gemini, Ollama)
    can be plugged in cleanly without modifying Ask NEXORA routing."""

    @abstractmethod
    def answer(self, query: str, context: Dict[str, Any]) -> Dict[str, Any]:
        raise NotImplementedError


class GroundedLocalProvider(BaseLLMProvider):
    """Transparent, evidence-grounded rule-based responder for offline/demo operation.
    Never fabricates data: explicitly states when evidence is unavailable."""

    def answer(self, query: str, context: Dict[str, Any]) -> Dict[str, Any]:
        q = query.lower()
        incidents = context.get("incidents", [])
        latest = context.get("latest_metric", {})
        evidence = context.get("evidence", [])
        active = [i for i in incidents if i["status"] in ("Active", "Investigating")]
        focus_inc = context.get("focus_incident") or (active[0] if active else (incidents[0] if incidents else None))

        citations: List[Dict[str, str]] = []
        unavailable_note = ""

        def cite(ev_list: List[Dict[str, Any]], max_n: int = 3):
            for e in ev_list[:max_n]:
                citations.append({"id": e["id"], "title": e["title"], "source": e["source"]})

        if not focus_inc:
            return {
                "content": "No incident records are currently available in the database, so I cannot determine a root cause. Please wait for telemetry ingestion or trigger a demo simulation.",
                "citations": [],
                "meta": {"mode": "local-grounded", "data_available": False, "is_demo": True},
            }

        inc_ev = [e for e in evidence if e.get("incident_id") == focus_inc["id"]]

        if any(k in q for k in ["similar", "previous", "history", "memory"]):
            mem = search_incident_memory(focus_inc["id"])
            top = mem.get("matches", [])[:3]
            if not top:
                body = f"No similar historical incidents were found in Incident Memory for **{focus_inc['id']}**."
            else:
                lines = [
                    f"• **{m['id']} ({m['similarity_pct']}% match)** — {m['title']} · Root cause: {m.get('root_cause_summary') or 'Unavailable'}"
                    for m in top
                ]
                body = f"Historical matches for **{focus_inc['id']}** from Incident Memory:\n\n" + "\n".join(lines)
                cite(inc_ev, 2)
        elif any(k in q for k in ["which agent", "who detected", "agent"]):
            body = (
                f"**{focus_inc['id']}** is primarily assigned to **`{focus_inc['assigned_agent']}`**, orchestrated by the **Supervisor Agent**.\n\n"
                f"• Primary detector: `{focus_inc['assigned_agent']}`\n"
                f"• Verification status: **{focus_inc['root_cause_status']}** ({focus_inc['confidence_score']}% confidence)\n"
                f"• Evidence records collected: **{len(inc_ev)}** item(s)"
            )
            cite(inc_ev, 3)
        elif any(k in q for k in ["evidence", "support", "proof"]):
            if not inc_ev:
                body = f"Evidence ledger data for **{focus_inc['id']}** is currently unavailable."
            else:
                lines = [f"• **`{e['id']}`** ({int(e['relevance']*100)}% relevance, `{e['source']}`): {e['title']}" for e in inc_ev[:5]]
                body = f"Evidence supporting diagnosis for **{focus_inc['id']}**:\n\n" + "\n".join(lines)
                cite(inc_ev, 4)
        elif any(k in q for k in ["affected", "service", "impact", "blast"]):
            services = focus_inc.get("affected_services", [focus_inc["affected_component"]])
            body = (
                f"Affected components for **{focus_inc['id']}** ({focus_inc['severity']}):\n\n"
                f"• Primary component: **{focus_inc['affected_component']}**\n"
                f"• Cascading services: " + ", ".join(f"`{s}`" for s in services) + "\n"
                f"• Estimated impacted users: **{focus_inc.get('impact_users', 0):,}**"
            )
            cite(inc_ev, 2)
        elif any(k in q for k in ["next", "step", "recommend", "investigate", "fix", "should i"]):
            steps = focus_inc.get("recommended_steps", [])
            if not steps:
                body = f"No recommended next steps are recorded yet for **{focus_inc['id']}**."
            else:
                body = (
                    f"Recommended **read-only investigation steps** for **{focus_inc['id']}** (NEXORA AI never auto-remediates):\n\n"
                    + "\n".join(f"• {s}" for s in steps)
                )
                cite(inc_ev, 2)
        elif any(k in q for k in ["slow", "latency", "cpu", "memory", "ram", "disk", "system"]):
            body = (
                f"Current live telemetry snapshot (source: `{latest.get('source', 'simulated')}`):\n\n"
                f"• **Health Score:** {latest.get('health_score', 'N/A')} / 100\n"
                f"• **CPU:** {latest.get('cpu', 'N/A')}% · **Memory:** {latest.get('memory', 'N/A')}% · **Disk:** {latest.get('disk', 'N/A')}%\n"
                f"• **API Latency:** {latest.get('api_latency_ms', 'N/A')} ms · **Error Rate:** {latest.get('error_rate', 'N/A')}%\n\n"
                f"Primary driver of slowdown: **{focus_inc['id']}** — {focus_inc.get('root_cause_summary') or focus_inc['description']}"
            )
            cite(inc_ev, 3)
        elif any(k in q for k in ["cause", "why", "root", "inc-"]):
            missing = focus_inc.get("missing_evidence", [])
            if missing:
                unavailable_note = "\n\n**Data gaps flagged by Verifier:** " + "; ".join(missing)
            body = (
                f"**{focus_inc['id']} — {focus_inc['title']}**\n"
                f"Status: **{focus_inc['root_cause_status']}** · Confidence: **{focus_inc['confidence_score']}%**\n\n"
                f"**Root Cause Assessment:** {focus_inc.get('root_cause_summary') or 'Investigation still in progress; insufficient evidence to conclude.'}\n\n"
                f"**Verification Note:** {focus_inc.get('verification_notes') or 'Pending verifier pass.'}"
                + unavailable_note
            )
            cite(inc_ev, 3)
        else:
            body = (
                f"I analyzed your current read-only telemetry and incident ledger (**{len(active)}** active incident(s)). "
                f"Top priority is **{focus_inc['id']}** ({focus_inc['severity']} · {focus_inc['confidence_score']}% confidence): "
                f"{focus_inc.get('root_cause_summary') or focus_inc['description']}\n\n"
                "Try asking: *\"What caused this incident?\"*, *\"Which agent detected it?\"*, *\"What evidence supports this?\"*, "
                "*\"Are there similar previous incidents?\"*, or *\"What should I investigate next?\"*"
            )
            cite(inc_ev, 2)

        return {
            "content": body,
            "citations": citations,
            "meta": {
                "mode": "local-grounded (transparent rule engine)",
                "provider": load_settings().get("llm", {}).get("provider", "local-grounded"),
                "data_available": True,
                "is_demo": True,
                "incident_id": focus_inc["id"],
            },
        }


def get_llm_provider() -> BaseLLMProvider:
    # Future external providers (OpenAI / Anthropic / Gemini / Ollama) plug in here
    return GroundedLocalProvider()


def build_chat_context(query: str, incident_id: Optional[str] = None) -> Dict[str, Any]:
    with get_conn() as conn:
        inc_rows = conn.execute("SELECT * FROM incidents ORDER BY detected_at DESC").fetchall()
        metric_row = conn.execute("SELECT * FROM metrics_history ORDER BY id DESC LIMIT 1").fetchone()
    incidents = []
    for r in inc_rows:
        d = dict(r)
        for k in ("affected_services", "symptoms", "recommended_steps", "missing_evidence", "tags"):
            try:
                d[k] = json.loads(d[k])
            except Exception:
                d[k] = []
        incidents.append(d)

    focus = None
    if incident_id:
        focus = next((i for i in incidents if i["id"] == incident_id), None)
    if not focus:
        for i in incidents:
            if i["id"].lower() in query.lower():
                focus = i
                break
    return {
        "incidents": incidents,
        "focus_incident": focus,
        "latest_metric": dict(metric_row) if metric_row else {},
        "evidence": list_evidence(limit=60),
    }
