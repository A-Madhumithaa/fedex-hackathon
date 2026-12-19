from __future__ import annotations

import asyncio
import json
import uuid
from typing import Any, Awaitable, Callable, Dict, Optional

from .monitoring_collector import collector
from .evidence_ledger import add_evidence
from .hypothesis_engine import create_hypothesis, run_tournament
from .verification_engine import verify_incident
from .reporting_service import generate_report
from .fault_tolerance import record_audit_event
from ..agents.supervisor import supervisor
from ..agents.base import update_agent_state
from ..database import get_conn, utc_now_iso

SCENARIOS: Dict[str, Dict[str, Any]] = {
    "memory_leak_cascade": {
        "title": "Simulated Memory Leak Cascade in payment-worker-01",
        "description": "Unbounded object retention drives RSS above 91%, triggering GC stalls, API 504 latency spikes, and Kafka consumer lag.",
        "category": "Memory",
        "severity": "Critical",
        "service": "payment-worker-01",
        "overlay": {"memory": 24.0, "cpu": 16.0, "latency": 540.0, "error_rate": 4.8},
        "root_cause": "Simulated unbounded cache growth in payment-worker-01 caused heap exhaustion, cascading into API latency and pipeline lag.",
        "hypotheses": [
            ("Unbounded Cache Retention in payment-worker-01", "Linear RSS climb matches simulated batch worker leak.", "memory_agent", 90.0, 93.0, 5.0),
            ("Primary Database Lock Contention", "Candidate cause checked and contradicted by nominal DB pool metrics.", "database_agent", 21.0, 24.0, 82.0),
        ],
    },
    "cpu_saturation": {
        "title": "Simulated CPU Saturation Burst on compute-pool-04",
        "description": "Runaway regex backtracking job pinned worker cores above 94%, elevating request queue wait times.",
        "category": "CPU",
        "severity": "High",
        "service": "compute-pool-04",
        "overlay": {"cpu": 34.0, "memory": 6.0, "latency": 390.0, "error_rate": 2.9},
        "root_cause": "Simulated CPU-bound regex loop saturated worker threads on compute-pool-04.",
        "hypotheses": [
            ("Runaway Compute Thread / Regex Backtracking", "CPU spiked immediately following input payload burst.", "cpu_agent", 87.0, 89.0, 8.0),
            ("Storage IO Wait Bottleneck", "Ruled out by steady NVMe queue depth.", "disk_agent", 19.0, 22.0, 74.0),
        ],
    },
    "db_pool_exhaustion": {
        "title": "Simulated Connection Pool Exhaustion on postgres-primary",
        "description": "Unthrottled reporting query consumed primary pool connections, queuing transactional API writes.",
        "category": "Database",
        "severity": "Critical",
        "service": "postgres-primary",
        "overlay": {"cpu": 14.0, "memory": 12.0, "latency": 680.0, "error_rate": 5.4},
        "root_cause": "Simulated unthrottled analytics query exhausted the primary connection pool (97/100).",
        "hypotheses": [
            ("Primary Connection Pool Exhaustion (97/100)", "Matches queued write latency and DB agent telemetry.", "database_agent", 92.0, 94.0, 4.0),
            ("Cross-AZ Network Partition", "Contradicted by nominal RTT telemetry.", "network_agent", 17.0, 20.0, 85.0),
        ],
    },
    "network_packet_loss": {
        "title": "Simulated Ingress Packet Loss Spike in Edge Zone A",
        "description": "Elevated TCP retransmits increased API timeout rates and outbound webhook retries.",
        "category": "Network",
        "severity": "High",
        "service": "edge-ingress-a",
        "overlay": {"network": 140.0, "latency": 460.0, "error_rate": 3.4},
        "root_cause": "Simulated burst ingress congestion drove TCP retransmits and gateway timeouts.",
        "hypotheses": [
            ("Ingress Congestion & TCP Retransmit Storm", "Directly aligned with network flow spike.", "network_agent", 85.0, 88.0, 9.0),
            ("Application Memory Exhaustion", "Memory utilization remained stable.", "memory_agent", 24.0, 25.0, 72.0),
        ],
    },
}


class SimulationOrchestrator:
    """Runs a real-pipeline demo incident through detection, Supervisor coordination,
    specialist agents, evidence ledger, hypothesis tournament, verification, replay, and report generation."""

    def __init__(self) -> None:
        self.running = False
        self.current_incident_id: Optional[str] = None
        self.stage: str = "idle"

    async def start(
        self,
        scenario_key: str,
        speed: float,
        broadcast: Callable[[Dict[str, Any]], Awaitable[None]],
    ) -> Dict[str, Any]:
        if self.running:
            return {"started": False, "message": "A simulation is already running.", "incident_id": self.current_incident_id}

        cfg = SCENARIOS.get(scenario_key, SCENARIOS["memory_leak_cascade"])
        inc_id = f"INC-SIM-{uuid.uuid4().hex[:4].upper()}"
        self.running = True
        self.current_incident_id = inc_id
        self.stage = "detecting"

        asyncio.create_task(self._run(inc_id, scenario_key, cfg, speed, broadcast))
        return {"started": True, "incident_id": inc_id, "scenario": scenario_key, "title": cfg["title"], "is_demo": True}

    def _log(self, level: str, source: str, service: str, message: str, agent_id: Optional[str] = None) -> None:
        with get_conn() as conn:
            conn.execute(
                "INSERT INTO logs (timestamp, level, source, service, agent_id, message, metadata) VALUES (?,?,?,?,?,?,?)",
                (utc_now_iso(), level, source, service, agent_id, message, json.dumps({"demo": True})),
            )

    def _replay(self, inc_id: str, step: int, lane: str, etype: str, title: str, desc: str, severity: str, agent_id: str) -> None:
        with get_conn() as conn:
            conn.execute(
                """
                INSERT INTO replay_events (
                    incident_id, timestamp, step_index, lane, event_type,
                    title, description, severity, agent_id, duration_ms, metadata
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?)
                """,
                (inc_id, utc_now_iso(), step, lane, etype, title, desc, severity, agent_id, 650, json.dumps({"demo": True})),
            )

    async def _run(
        self,
        inc_id: str,
        scenario_key: str,
        cfg: Dict[str, Any],
        speed: float,
        broadcast: Callable[[Dict[str, Any]], Awaitable[None]],
    ) -> None:
        delay = max(0.35, 1.1 / max(0.5, speed))
        try:
            now = utc_now_iso()
            collector.set_overlay(scenario=scenario_key, **cfg["overlay"])
            sample = collector.collect()

            with get_conn() as conn:
                conn.execute(
                    """
                    INSERT INTO incidents (
                        id, title, description, category, severity, status, affected_component,
                        affected_services, detected_at, updated_at, assigned_agent,
                        root_cause_status, root_cause_summary, confidence_score, impact_users,
                        total_alerts, symptoms, recommended_steps, missing_evidence,
                        verification_notes, is_demo, is_historical, tags
                    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                    """,
                    (
                        inc_id, cfg["title"], cfg["description"], cfg["category"], cfg["severity"],
                        "Investigating", cfg["service"],
                        json.dumps([cfg["service"], "api-gateway", "invoice-pipeline"]),
                        now, now, supervisor.select_agents(cfg["title"], cfg["description"])["primary_agent"],
                        "In Progress", None, 0.0, 940, 12,
                        json.dumps([f"Telemetry spike injected ({scenario_key})", "Automated anomaly threshold breached"]),
                        json.dumps([
                            f"Inspect recent deployment diffs on {cfg['service']} (read-only)",
                            "Review collected evidence ledger items linked to this incident",
                            "Export diagnostic report for engineering hand-off",
                        ]),
                        json.dumps(["Live kernel profiler unavailable in read-only demo mode"]),
                        "Simulation running through multi-agent verification pipeline.",
                        1, 0, json.dumps(["demo-simulation", cfg["category"].lower()]),
                    ),
                )

            self._log("ERROR", "anomaly_detection", cfg["service"], f"[DEMO] {cfg['title']} detected ({inc_id})", "supervisor")
            self._replay(inc_id, 1, "Incident", "anomaly", f"Detected {inc_id}", cfg["description"], cfg["severity"], "supervisor")
            await broadcast({"type": "simulation_event", "stage": "detected", "incident_id": inc_id, "message": f"Anomaly detected: {cfg['title']}"})
            await asyncio.sleep(delay)

            self.stage = "investigating"
            self._replay(inc_id, 2, "Agents", "assign", "Supervisor Dispatched Specialists", "Adaptive routing invoked relevant specialist agents", "Info", "supervisor")
            await broadcast({"type": "simulation_event", "stage": "investigating", "incident_id": inc_id, "message": "Supervisor coordinating specialist agents..."})

            # Execute real Supervisor -> Specialist agents pipeline
            ctx = {"target_service": cfg["service"], "metrics": sample, "scenario": scenario_key, "missing_evidence": ["Live profiler unavailable in read-only demo mode"]}
            coord = await supervisor.coordinate(inc_id, cfg["title"], cfg["description"], ctx)
            await asyncio.sleep(delay)

            self.stage = "hypotheses"
            ev_list = []
            with get_conn() as conn:
                ev_list = [r["id"] for r in conn.execute("SELECT id FROM evidence WHERE incident_id = ?", (inc_id,)).fetchall()]
            for idx, (htitle, hdesc, hagent, hconf, hsup, hcon) in enumerate(cfg["hypotheses"]):
                create_hypothesis(
                    inc_id, htitle, hdesc, hagent, hconf, hsup, hcon,
                    supporting_evidence_ids=ev_list[:4] if idx == 0 else [],
                    contradicting_evidence_ids=ev_list[-1:] if idx == 1 else [],
                    reasoning="Generated during live simulated investigation pipeline.",
                )
            self._replay(inc_id, 3, "Hypotheses", "propose", "Hypothesis Tournament Created", f"{len(cfg['hypotheses'])} competing hypotheses scored", "High", "verifier_agent")
            await broadcast({"type": "simulation_event", "stage": "hypotheses", "incident_id": inc_id, "message": "Running hypothesis tournament..."})
            await asyncio.sleep(delay)

            self.stage = "verifying"
            run_tournament(inc_id)
            verification = verify_incident(inc_id, ["Live profiler unavailable in read-only demo mode"])
            self._replay(inc_id, 4, "Verification", "verify", f"Verifier Scored {verification['confidence_score']}%", verification["explanation"], "Success", "verifier_agent")
            self._log("SUCCESS", "verifier_agent", cfg["service"], f"[DEMO] {inc_id} verified at {verification['confidence_score']}% confidence", "verifier_agent")

            with get_conn() as conn:
                conn.execute(
                    """
                    UPDATE incidents SET
                        root_cause_status = ?,
                        root_cause_summary = ?,
                        confidence_score = ?,
                        verification_notes = ?,
                        updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        verification["status"], cfg["root_cause"],
                        verification["confidence_score"], verification["explanation"],
                        utc_now_iso(), inc_id,
                    ),
                )

            self._replay(inc_id, 5, "Diagnosis", "conclude", "Diagnosis Published", cfg["root_cause"], "Success", "supervisor")
            rep = generate_report(inc_id, fmt="html")
            record_audit_event("health_check", "Info", "simulation_service", f"Completed demo simulation {inc_id}; generated report {rep['id']}.", agent_id="supervisor", incident_id=inc_id, status="Completed")
            await broadcast({
                "type": "simulation_event",
                "stage": "completed",
                "incident_id": inc_id,
                "report_id": rep["id"],
                "confidence": verification["confidence_score"],
                "message": f"Investigation complete: {inc_id} verified at {verification['confidence_score']}% confidence.",
            })

            # Keep overlay elevated briefly, then gracefully normalize telemetry
            await asyncio.sleep(delay * 5)
        except Exception as exc:
            record_audit_event("tool_failure", "Error", "simulation_service", f"Simulation {inc_id} error: {exc}", incident_id=inc_id, status="Failed")
            await broadcast({"type": "simulation_event", "stage": "failed", "incident_id": inc_id, "message": str(exc)})
        finally:
            collector.clear_overlay()
            update_agent_state("supervisor", status="Active", progress=100, load_pct=38.0)
            self.running = False
            self.stage = "idle"


simulator = SimulationOrchestrator()
