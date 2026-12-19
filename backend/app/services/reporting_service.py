from __future__ import annotations

import html
import json
import uuid
from typing import Any, Dict, List, Optional

from ..database import get_conn, utc_now_iso
from .evidence_ledger import list_evidence
from .hypothesis_engine import list_hypotheses


def generate_report(incident_id: str, fmt: str = "html", title: Optional[str] = None) -> Dict[str, Any]:
    """Module 9: Build downloadable diagnostic report in JSON / HTML / Printable PDF format."""
    with get_conn() as conn:
        inc_row = conn.execute("SELECT * FROM incidents WHERE id = ?", (incident_id,)).fetchone()
        if not inc_row:
            raise ValueError(f"Incident {incident_id} not found")
        inc = dict(inc_row)
        for k in ("affected_services", "symptoms", "recommended_steps", "missing_evidence", "tags"):
            try:
                inc[k] = json.loads(inc[k])
            except Exception:
                inc[k] = []

        runs = [dict(r) for r in conn.execute("SELECT * FROM agent_runs WHERE incident_id = ? ORDER BY id ASC", (incident_id,)).fetchall()]
        replay = [dict(r) for r in conn.execute("SELECT * FROM replay_events WHERE incident_id = ? ORDER BY step_index ASC", (incident_id,)).fetchall()]
        metrics = [dict(r) for r in conn.execute("SELECT * FROM metrics_history ORDER BY id DESC LIMIT 12").fetchall()]

    evidence = list_evidence(incident_id=incident_id)
    hypotheses = list_hypotheses(incident_id)
    now = utc_now_iso()
    rep_id = f"RPT-{uuid.uuid4().hex[:6].upper()}"
    rep_title = title or f"Diagnostic Report — {incident_id}: {inc['title']}"

    payload = {
        "report_id": rep_id,
        "generated_at": now,
        "platform": "NEXORA AI v3.0.0",
        "mode": "READ-ONLY / EVIDENCE-GROUNDED",
        "incident": inc,
        "metrics_snapshot": list(reversed(metrics)),
        "evidence": evidence,
        "hypotheses": hypotheses,
        "agent_runs": runs,
        "timeline": replay,
    }
    json_str = json.dumps(payload, indent=2)

    ev_rows = "".join(
        f"<tr><td>{html.escape(e['id'])}</td><td>{html.escape(e['source_type'])}</td><td>{html.escape(e['title'])}</td><td>{int(e['relevance']*100)}%</td></tr>"
        for e in evidence
    )
    hyp_rows = "".join(
        f"<tr><td>{html.escape(h['id'])}</td><td>{html.escape(h['title'])}</td><td>{html.escape(h['verification_status'])}</td><td>{h['confidence']}%</td></tr>"
        for h in hypotheses
    )
    step_items = "".join(f"<li>{html.escape(s)}</li>" for s in inc["recommended_steps"])
    sym_items = "".join(f"<li>{html.escape(s)}</li>" for s in inc["symptoms"])

    content_html = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>{html.escape(rep_title)}</title>
<style>
  body {{ font-family: Inter, system-ui, sans-serif; background: #050816; color: #E6EAF5; margin: 0; padding: 36px; line-height: 1.55; }}
  .wrap {{ max-width: 960px; margin: 0 auto; background: #0A1024; border: 1px solid rgba(148,163,184,.2); border-radius: 16px; padding: 32px; }}
  .eyebrow {{ font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: #22D3EE; }}
  h1 {{ margin: 8px 0 4px; font-size: 26px; }}
  h2 {{ margin: 28px 0 10px; font-size: 15px; text-transform: uppercase; letter-spacing: .1em; color: #9AA6C7; border-bottom: 1px solid rgba(148,163,184,.16); padding-bottom: 6px; }}
  .grid {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 20px 0; }}
  .kpi {{ background: #0F1730; border: 1px solid rgba(99,102,241,.28); border-radius: 10px; padding: 12px; }}
  .kpi .lbl {{ font-size: 10px; color: #64709A; text-transform: uppercase; letter-spacing: .12em; }}
  .kpi .val {{ font-size: 20px; font-weight: 700; margin-top: 4px; color: #22D3EE; }}
  table {{ width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13px; }}
  th, td {{ text-align: left; padding: 9px 10px; border-bottom: 1px solid rgba(148,163,184,.12); }}
  th {{ color: #64709A; text-transform: uppercase; font-size: 11px; letter-spacing: .08em; }}
  .badge {{ display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 600; background: rgba(239,68,68,.18); color: #F87171; border: 1px solid rgba(239,68,68,.4); }}
  .note {{ font-size: 12px; color: #9AA6C7; margin-top: 24px; padding-top: 14px; border-top: 1px dashed rgba(148,163,184,.2); }}
  @media print {{ body {{ background: #fff; color: #111; }} .wrap {{ background: #fff; border: none; }} .kpi {{ background: #f8fafc; }} }}
</style>
</head>
<body>
<div class="wrap">
  <div class="eyebrow">NEXORA AI · DIAGNOSTIC REPORT · {html.escape(rep_id)}</div>
  <h1>{html.escape(inc['id'])}: {html.escape(inc['title'])}</h1>
  <div><span class="badge">{html.escape(inc['severity'])}</span> &nbsp; Generated: {html.escape(now)} · Mode: READ-ONLY</div>
  <div class="grid">
    <div class="kpi"><div class="lbl">Category</div><div class="val">{html.escape(inc['category'])}</div></div>
    <div class="kpi"><div class="lbl">Status</div><div class="val">{html.escape(inc['status'])}</div></div>
    <div class="kpi"><div class="lbl">Confidence</div><div class="val">{inc['confidence_score']}%</div></div>
    <div class="kpi"><div class="lbl">Root Cause</div><div class="val">{html.escape(inc['root_cause_status'])}</div></div>
  </div>
  <h2>Executive Root Cause Summary</h2>
  <p>{html.escape(inc.get('root_cause_summary') or inc['description'])}</p>
  <h2>Observed Symptoms</h2>
  <ul>{sym_items}</ul>
  <h2>Evidence Ledger ({len(evidence)} items)</h2>
  <table><thead><tr><th>ID</th><th>Source</th><th>Title</th><th>Relevance</th></tr></thead><tbody>{ev_rows}</tbody></table>
  <h2>Hypothesis Tournament</h2>
  <table><thead><tr><th>ID</th><th>Hypothesis</th><th>Status</th><th>Confidence</th></tr></thead><tbody>{hyp_rows}</tbody></table>
  <h2>Recommended Next Steps (Manual Review — Read-Only)</h2>
  <ul>{step_items}</ul>
  <div class="note">Verification Notes: {html.escape(inc.get('verification_notes') or 'N/A')}<br/>NEXORA AI operates in strict Read-Only Monitoring Mode. No automatic remediation actions were executed.</div>
</div>
</body>
</html>"""

    size_bytes = len(content_html.encode("utf-8")) if fmt != "json" else len(json_str.encode("utf-8"))
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO reports (id, incident_id, title, format, created_at, confidence_score, root_cause, content_json, content_html, size_bytes)
            VALUES (?,?,?,?,?,?,?,?,?,?)
            """,
            (
                rep_id, incident_id, rep_title, fmt, now,
                inc["confidence_score"], inc.get("root_cause_summary") or "",
                json_str, content_html, size_bytes,
            ),
        )
    return {
        "id": rep_id,
        "incident_id": incident_id,
        "title": rep_title,
        "format": fmt,
        "created_at": now,
        "confidence_score": inc["confidence_score"],
        "root_cause": inc.get("root_cause_summary") or "",
        "size_bytes": size_bytes,
        "content_json": payload,
        "content_html": content_html,
    }


def list_reports() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT id, incident_id, title, format, created_at, confidence_score, root_cause, size_bytes FROM reports ORDER BY created_at DESC"
        ).fetchall()
    return [dict(r) for r in rows]


def get_report(report_id: str) -> Optional[Dict[str, Any]]:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
    if not row:
        return None
    d = dict(row)
    try:
        d["content_json"] = json.loads(d["content_json"])
    except Exception:
        pass
    return d
