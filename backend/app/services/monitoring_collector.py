from __future__ import annotations

import math
import random
import time
from typing import Any, Dict, List, Optional

from ..database import get_conn, load_settings, utc_now_iso

try:
    import psutil  # type: ignore
    HAS_PSUTIL = True
except Exception:
    psutil = None
    HAS_PSUTIL = False


class MonitoringCollector:
    """Module 1: Read-only real-time system collector (psutil + safe simulated telemetry fallback)."""

    def __init__(self) -> None:
        self._tick = 0
        self._last_net = None
        self._last_net_ts = None
        self.simulation_overlay: Dict[str, float] = {
            "cpu": 0.0,
            "memory": 0.0,
            "disk": 0.0,
            "network": 0.0,
            "latency": 0.0,
            "error_rate": 0.0,
        }
        self.active_scenario: Optional[str] = None
        if HAS_PSUTIL:
            try:
                psutil.cpu_percent(interval=None)
                self._last_net = psutil.net_io_counters()
                self._last_net_ts = time.time()
            except Exception:
                pass

    def set_overlay(self, scenario: Optional[str] = None, **kwargs: float) -> None:
        self.active_scenario = scenario
        for k in self.simulation_overlay:
            if k in kwargs:
                self.simulation_overlay[k] = float(kwargs[k])

    def clear_overlay(self) -> None:
        self.active_scenario = None
        for k in self.simulation_overlay:
            self.simulation_overlay[k] = 0.0

    def collect(self) -> Dict[str, Any]:
        self._tick += 1
        settings = load_settings()
        mode = settings.get("telemetry_mode", "hybrid")
        now = utc_now_iso()

        used_real = False
        cpu = 46.0 + math.sin(self._tick * 0.25) * 9.0 + random.uniform(-2.0, 2.5)
        memory = 66.0 + math.cos(self._tick * 0.12) * 5.0 + random.uniform(-0.8, 1.2)
        disk = 64.2 + math.sin(self._tick * 0.05) * 0.4
        net_in = 108.0 + math.sin(self._tick * 0.3) * 24.0 + random.uniform(-6, 8)
        net_out = 72.0 + math.cos(self._tick * 0.28) * 16.0 + random.uniform(-4, 6)

        if HAS_PSUTIL and mode in ("hybrid", "psutil"):
            try:
                real_cpu = psutil.cpu_percent(interval=None)
                real_mem = psutil.virtual_memory().percent
                real_disk = psutil.disk_usage("/").percent
                net_now = psutil.net_io_counters()
                ts_now = time.time()
                if self._last_net and self._last_net_ts and (ts_now - self._last_net_ts) > 0.2:
                    dt = ts_now - self._last_net_ts
                    # Convert bytes/sec to Mbps
                    real_in = max(0.0, ((net_now.bytes_recv - self._last_net.bytes_recv) * 8) / (dt * 1_000_000))
                    real_out = max(0.0, ((net_now.bytes_sent - self._last_net.bytes_sent) * 8) / (dt * 1_000_000))
                    self._last_net = net_now
                    self._last_net_ts = ts_now
                    if real_in > 0.1 or mode == "psutil":
                        net_in = round(real_in + 12.0 if mode == "hybrid" else real_in, 1)
                        net_out = round(real_out + 8.0 if mode == "hybrid" else real_out, 1)
                if mode == "psutil":
                    cpu, memory, disk = real_cpu, real_mem, real_disk
                else:
                    # Blend real host telemetry with smooth cluster signal for rich demo stability
                    cpu = (real_cpu * 0.55) + (cpu * 0.45)
                    memory = (real_mem * 0.5) + (memory * 0.5)
                    disk = (real_disk * 0.6) + (disk * 0.4)
                used_real = True
            except Exception:
                used_real = False

        # Apply active demo/simulation overlay if running
        cpu = max(5.0, min(99.5, cpu + self.simulation_overlay["cpu"]))
        memory = max(12.0, min(99.2, memory + self.simulation_overlay["memory"]))
        disk = max(10.0, min(99.0, disk + self.simulation_overlay["disk"]))
        net_in = max(2.0, net_in + self.simulation_overlay["network"])
        net_out = max(1.0, net_out + self.simulation_overlay["network"] * 0.65)

        latency = max(65.0, 178.0 + max(0, cpu - 62) * 5.2 + max(0, memory - 72) * 14.0 + self.simulation_overlay["latency"] + random.uniform(-14, 18))
        error_rate = max(0.1, min(28.0, 0.45 + max(0, memory - 78) * 0.25 + max(0, cpu - 80) * 0.2 + self.simulation_overlay["error_rate"] + random.uniform(-0.08, 0.12)))
        rps = max(120.0, 1280.0 + math.sin(self._tick * 0.2) * 165.0 - error_rate * 18.0 + random.uniform(-35, 35))

        health = 100.0 - (
            max(0.0, cpu - 65.0) * 0.45
            + max(0.0, memory - 72.0) * 0.95
            + max(0.0, disk - 80.0) * 0.6
            + error_rate * 2.4
            + max(0.0, latency - 350.0) * 0.015
        )
        health = round(max(18.0, min(99.5, health)), 1)

        sample = {
            "timestamp": now,
            "cpu": round(cpu, 1),
            "memory": round(memory, 1),
            "disk": round(disk, 1),
            "network_in": round(net_in, 1),
            "network_out": round(net_out, 1),
            "api_latency_ms": round(latency, 1),
            "error_rate": round(error_rate, 2),
            "requests_per_sec": round(rps, 0),
            "health_score": health,
            "source": "hybrid (psutil+sim)" if (used_real and mode == "hybrid") else ("psutil" if used_real else "simulated"),
            "is_simulated": not (used_real and mode == "psutil"),
            "active_scenario": self.active_scenario,
        }

        with get_conn() as conn:
            conn.execute(
                """
                INSERT INTO metrics_history (
                    timestamp, cpu, memory, disk, network_in, network_out,
                    api_latency_ms, error_rate, requests_per_sec, health_score, source, is_simulated
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
                """,
                (
                    sample["timestamp"], sample["cpu"], sample["memory"], sample["disk"],
                    sample["network_in"], sample["network_out"], sample["api_latency_ms"],
                    sample["error_rate"], sample["requests_per_sec"], sample["health_score"],
                    sample["source"], 1 if sample["is_simulated"] else 0,
                ),
            )
            # Keep last 500 telemetry rows for snappy performance
            conn.execute(
                "DELETE FROM metrics_history WHERE id NOT IN (SELECT id FROM metrics_history ORDER BY id DESC LIMIT 500)"
            )

        return sample

    def get_processes(self) -> List[Dict[str, Any]]:
        """Return safe read-only process table."""
        procs: List[Dict[str, Any]] = []
        if HAS_PSUTIL:
            try:
                for p in psutil.process_iter(["pid", "name", "cpu_percent", "memory_percent", "status"]):
                    info = p.info
                    if not info.get("name"):
                        continue
                    procs.append({
                        "pid": info["pid"],
                        "name": info["name"][:36],
                        "cpu": round(float(info.get("cpu_percent") or 0.0), 1),
                        "memory": round(float(info.get("memory_percent") or 0.0), 1),
                        "status": info.get("status") or "running",
                        "source": "psutil",
                    })
                procs.sort(key=lambda x: (x["memory"], x["cpu"]), reverse=True)
                procs = procs[:12]
            except Exception:
                procs = []

        if not procs:
            procs = [
                {"pid": 4120, "name": "billing-worker-02", "cpu": round(34 + random.uniform(-3, 5) + self.simulation_overlay["cpu"] * 0.4, 1), "memory": round(min(94, 42 + self.simulation_overlay["memory"] * 0.5), 1), "status": "warning", "source": "simulated"},
                {"pid": 2841, "name": "api-gateway", "cpu": round(19 + random.uniform(-2, 4), 1), "memory": 14.2, "status": "running", "source": "simulated"},
                {"pid": 3102, "name": "postgres-primary", "cpu": round(16 + random.uniform(-2, 3), 1), "memory": 18.7, "status": "running", "source": "simulated"},
                {"pid": 1924, "name": "kafka-consumer", "cpu": round(11 + random.uniform(-1, 3), 1), "memory": 8.4, "status": "running", "source": "simulated"},
                {"pid": 5210, "name": "analytics-api", "cpu": round(14 + random.uniform(-2, 4), 1), "memory": 9.1, "status": "running", "source": "simulated"},
                {"pid": 1104, "name": "redis-cache", "cpu": round(6 + random.uniform(-1, 2), 1), "memory": 5.3, "status": "running", "source": "simulated"},
            ]
        return procs

    def get_services_inventory(self, latest: Dict[str, Any]) -> List[Dict[str, Any]]:
        mem = latest.get("memory", 68.0)
        cpu = latest.get("cpu", 48.0)
        lat = latest.get("api_latency_ms", 180.0)
        return [
            {
                "id": "billing-worker-02", "name": "billing-worker-02", "type": "10.24.4.18 · Worker Pool",
                "status": "critical" if mem > 84 else ("warning" if mem > 74 else "healthy"),
                "metric_a_label": "CPU", "metric_a": round(min(99, cpu * 1.12), 0),
                "metric_b_label": "MEM", "metric_b": round(min(99, mem * 1.08), 0),
                "latency_ms": round(lat * 0.42, 0),
            },
            {
                "id": "api-gateway", "name": "api-gateway", "type": "10.24.1.04 · Edge Envoy",
                "status": "warning" if lat > 340 else "healthy",
                "metric_a_label": "CPU", "metric_a": round(min(99, cpu * 0.85), 0),
                "metric_b_label": "MEM", "metric_b": round(min(99, mem * 0.62), 0),
                "latency_ms": round(lat, 0),
            },
            {
                "id": "analytics-api", "name": "analytics-api", "type": "10.24.2.12 · FastAPI",
                "status": "warning",
                "metric_a_label": "CPU", "metric_a": round(min(99, cpu * 0.94), 0),
                "metric_b_label": "MEM", "metric_b": round(min(99, mem * 0.78), 0),
                "latency_ms": 645,
            },
            {
                "id": "postgres-primary", "name": "postgres-primary", "type": "10.24.8.02 · RDS PG16",
                "status": "healthy",
                "metric_a_label": "CPU", "metric_a": 39,
                "metric_b_label": "POOL", "metric_b": 62,
                "latency_ms": 14,
            },
            {
                "id": "invoice-pipeline", "name": "invoice-pipeline", "type": "10.24.6.21 · Kafka ETL",
                "status": "warning" if mem > 78 else "healthy",
                "metric_a_label": "CPU", "metric_a": round(min(99, cpu * 0.72), 0),
                "metric_b_label": "LAG", "metric_b": round(min(99, 54 + max(0, mem - 75) * 2.1), 0),
                "latency_ms": 218,
            },
            {
                "id": "redis-cache", "name": "redis-cache", "type": "10.24.3.09 · Cluster",
                "status": "healthy",
                "metric_a_label": "CPU", "metric_a": 18,
                "metric_b_label": "HIT", "metric_b": 61,
                "latency_ms": 3,
            },
        ]


collector = MonitoringCollector()
