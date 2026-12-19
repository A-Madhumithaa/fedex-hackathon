from __future__ import annotations

import asyncio
from typing import Any, Dict

from .base import BaseAgent
from ..services.evidence_ledger import add_evidence
from ..services.verification_engine import verify_incident


class CPUAgent(BaseAgent):
    agent_id = "cpu_agent"
    display_name = "CPU Agent"
    role = "Compute Diagnostics"

    async def investigate(self, incident_id: str, context: Dict[str, Any]) -> Dict[str, Any]:
        await asyncio.sleep(0.18)
        cpu = float(context.get("metrics", {}).get("cpu", 54.0))
        service = context.get("target_service", "worker-pool")
        elevated = cpu >= 75.0
        ev = add_evidence(
            incident_id, self.agent_id, "metric",
            f"CPU Snapshot: {cpu:.1f}% on {service}",
            "Elevated CPU contention detected across worker threads." if elevated else "CPU utilization within expected operating band; no sustained throttling.",
            relevance=0.88 if elevated else 0.45,
            agent_id=self.agent_id, service=service,
            severity="Critical" if cpu >= 88 else ("Warning" if elevated else "Info"),
            payload={"cpu_pct": cpu, "load_avg": [round(cpu / 22, 2), round(cpu / 25, 2), round(cpu / 28, 2)]},
            tags=["cpu", "compute"],
        )
        return {"finding": ev["description"], "confidence": 86.0 if elevated else 42.0, "evidence_ids": [ev["id"]]}


class MemoryAgent(BaseAgent):
    agent_id = "memory_agent"
    display_name = "Memory Agent"
    role = "Heap & RSS Analyst"

    async def investigate(self, incident_id: str, context: Dict[str, Any]) -> Dict[str, Any]:
        await asyncio.sleep(0.22)
        mem = float(context.get("metrics", {}).get("memory", 72.0))
        service = context.get("target_service", "billing-worker-02")
        high = mem >= 78.0
        ev = add_evidence(
            incident_id, self.agent_id, "metric",
            f"RSS Heap Pressure: {mem:.1f}% on {service}",
            f"Sustained memory growth detected ({mem:.1f}% utilization); post-GC reclamation stalled." if high else f"Memory nominal at {mem:.1f}%.",
            relevance=0.95 if high else 0.42,
            agent_id=self.agent_id, service=service,
            severity="Critical" if mem >= 88 else ("High" if high else "Info"),
            payload={"memory_pct": mem, "growth_rate_mb_min": 192 if high else 4},
            tags=["memory", "rss", "heap"],
        )
        return {"finding": ev["description"], "confidence": 92.0 if high else 38.0, "evidence_ids": [ev["id"]]}


class DiskAgent(BaseAgent):
    agent_id = "disk_agent"
    display_name = "Disk Agent"
    role = "Storage & I/O Analyst"

    async def investigate(self, incident_id: str, context: Dict[str, Any]) -> Dict[str, Any]:
        await asyncio.sleep(0.16)
        disk = float(context.get("metrics", {}).get("disk", 64.2))
        ev = add_evidence(
            incident_id, self.agent_id, "metric",
            f"NVMe Volume Utilization: {disk:.1f}%",
            "Disk space and IO wait within nominal limits; ruled out storage saturation.",
            relevance=0.41, agent_id=self.agent_id, service="nvme-primary", severity="Info",
            payload={"disk_pct": disk, "io_wait_pct": 2.8}, tags=["disk", "storage"],
        )
        return {"finding": ev["description"], "confidence": 35.0, "evidence_ids": [ev["id"]]}


class NetworkAgent(BaseAgent):
    agent_id = "network_agent"
    display_name = "Network Agent"
    role = "Packet & Flow Analyst"

    async def investigate(self, incident_id: str, context: Dict[str, Any]) -> Dict[str, Any]:
        await asyncio.sleep(0.16)
        net = float(context.get("metrics", {}).get("network_in", 112.0))
        spiky = net >= 220.0
        ev = add_evidence(
            incident_id, self.agent_id, "metric",
            f"Ingress Flow: {net:.1f} Mbps",
            "Burst packet retransmit rate detected across zone edge." if spiky else "Cross-AZ RTT steady at 1.9ms; no packet drops.",
            relevance=0.81 if spiky else 0.36, agent_id=self.agent_id, service="edge-network",
            severity="High" if spiky else "Info",
            payload={"ingress_mbps": net, "rtt_ms": 18.4 if spiky else 1.9}, tags=["network", "flow"],
        )
        return {"finding": ev["description"], "confidence": 80.0 if spiky else 32.0, "evidence_ids": [ev["id"]]}


class ProcessLogAgent(BaseAgent):
    agent_id = "process_log_agent"
    display_name = "Process & Log Agent"
    role = "Runtime Log Correlator"

    async def investigate(self, incident_id: str, context: Dict[str, Any]) -> Dict[str, Any]:
        await asyncio.sleep(0.24)
        service = context.get("target_service", "billing-worker-02")
        scenario = context.get("scenario", "memory_leak_cascade")
        msg = "Clustered 96 GC overhead / Allocation failure warnings preceding container restart." if "memory" in scenario else f"Clustered anomalous runtime warnings on {service}."
        ev = add_evidence(
            incident_id, self.agent_id, "log",
            "Runtime Error Log Cluster Detected",
            msg, relevance=0.90, agent_id=self.agent_id, service=service, severity="Critical",
            payload={"matched_lines": 96, "scenario": scenario}, tags=["logs", "runtime"],
        )
        return {"finding": msg, "confidence": 88.0, "evidence_ids": [ev["id"]]}


class APIAgent(BaseAgent):
    agent_id = "api_agent"
    display_name = "API Agent"
    role = "Endpoint Latency Analyst"

    async def investigate(self, incident_id: str, context: Dict[str, Any]) -> Dict[str, Any]:
        await asyncio.sleep(0.2)
        lat = float(context.get("metrics", {}).get("api_latency_ms", 190.0))
        err = float(context.get("metrics", {}).get("error_rate", 0.5))
        ev = add_evidence(
            incident_id, self.agent_id, "api",
            f"Gateway p99 Latency: {lat:.0f} ms (5xx {err:.1f}%)",
            f"Upstream saturation escalated p99 latency to {lat:.0f}ms with {err:.1f}% error rate.",
            relevance=0.87 if lat > 340 else 0.55, agent_id=self.agent_id, service="api-gateway",
            severity="Critical" if lat > 900 else ("High" if lat > 350 else "Info"),
            payload={"p99_ms": lat, "error_rate_pct": err}, tags=["api", "latency"],
        )
        return {"finding": ev["description"], "confidence": 84.0 if lat > 340 else 48.0, "evidence_ids": [ev["id"]]}


class PipelineAgent(BaseAgent):
    agent_id = "pipeline_agent"
    display_name = "Pipeline Agent"
    role = "ETL & DAG Inspector"

    async def investigate(self, incident_id: str, context: Dict[str, Any]) -> Dict[str, Any]:
        await asyncio.sleep(0.21)
        lag = 14800 if context.get("scenario") == "memory_leak_cascade" else 4120
        ev = add_evidence(
            incident_id, self.agent_id, "pipeline",
            f"Kafka Consumer Lag: {lag:,} messages",
            f"Downstream invoice-events consumer lagged behind at {lag:,} messages during upstream disruption.",
            relevance=0.80, agent_id=self.agent_id, service="invoice-pipeline", severity="High",
            payload={"topic": "invoice-events", "lag": lag}, tags=["pipeline", "kafka"],
        )
        return {"finding": ev["description"], "confidence": 78.0, "evidence_ids": [ev["id"]]}


class DatabaseAgent(BaseAgent):
    agent_id = "database_agent"
    display_name = "Database Agent"
    role = "Query & Pool Diagnostics"

    async def investigate(self, incident_id: str, context: Dict[str, Any]) -> Dict[str, Any]:
        await asyncio.sleep(0.19)
        is_db = "db" in context.get("scenario", "")
        desc = "Primary connection pool saturated at 97/100; 38 queued writes." if is_db else "Primary Postgres healthy (CPU 39%, pool 62/100, 0 lock waits)."
        ev = add_evidence(
            incident_id, self.agent_id, "db",
            "Database Pool Saturation" if is_db else "Database Pool Nominal",
            desc, relevance=0.94 if is_db else 0.82, agent_id=self.agent_id, service="postgres-primary",
            severity="Critical" if is_db else "Info",
            payload={"pool_used": 97 if is_db else 62, "pool_max": 100, "lock_waits": 14 if is_db else 0},
            tags=["database", "pool"],
        )
        return {"finding": desc, "confidence": 92.0 if is_db else 24.0, "evidence_ids": [ev["id"]]}


class ServiceHealthAgent(BaseAgent):
    agent_id = "service_health_agent"
    display_name = "Service Health Agent"
    role = "Quorum & Probe Monitor"

    async def investigate(self, incident_id: str, context: Dict[str, Any]) -> Dict[str, Any]:
        await asyncio.sleep(0.17)
        service = context.get("target_service", "billing-worker-02")
        ev = add_evidence(
            incident_id, self.agent_id, "event",
            f"Probe Instability on {service}",
            f"Readiness probe failures recorded on {service}; 3 container restart events (exit code 137).",
            relevance=0.91, agent_id=self.agent_id, service=service, severity="Critical",
            payload={"restarts": 3, "exit_code": 137}, tags=["health", "restart"],
        )
        return {"finding": ev["description"], "confidence": 89.0, "evidence_ids": [ev["id"]]}


class DependencyChangeAgent(BaseAgent):
    agent_id = "dependency_change_agent"
    display_name = "Dependency & Change Agent"
    role = "Change Diff Correlator"

    async def investigate(self, incident_id: str, context: Dict[str, Any]) -> Dict[str, Any]:
        await asyncio.sleep(0.18)
        service = context.get("target_service", "billing-worker-02")
        ev = add_evidence(
            incident_id, self.agent_id, "change",
            "Recent Release Correlated With Anomaly Onset",
            f"Deployment detected on {service} ~10 minutes prior to anomaly onset; candidate regression flagged.",
            relevance=0.89, agent_id=self.agent_id, service=service, severity="High",
            payload={"change_ref": "release-diff", "minutes_before_onset": 10}, tags=["change", "deploy"],
        )
        return {"finding": ev["description"], "confidence": 85.0, "evidence_ids": [ev["id"]]}


class VerifierAgent(BaseAgent):
    agent_id = "verifier_agent"
    display_name = "Verifier Agent"
    role = "Confidence & Audit Engine"

    async def investigate(self, incident_id: str, context: Dict[str, Any]) -> Dict[str, Any]:
        await asyncio.sleep(0.22)
        res = verify_incident(incident_id, context.get("missing_evidence", []))
        return {
            "finding": f"Verified at {res['confidence_score']}% confidence ({res['status']}).",
            "confidence": res["confidence_score"],
            "verification": res,
            "evidence_ids": [],
        }


SPECIALIST_REGISTRY: Dict[str, BaseAgent] = {
    a.agent_id: a
    for a in [
        CPUAgent(),
        MemoryAgent(),
        DiskAgent(),
        NetworkAgent(),
        ProcessLogAgent(),
        APIAgent(),
        PipelineAgent(),
        DatabaseAgent(),
        ServiceHealthAgent(),
        DependencyChangeAgent(),
        VerifierAgent(),
    ]
}
