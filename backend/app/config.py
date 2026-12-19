from __future__ import annotations

import os
from pathlib import Path
from typing import Dict, Any

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = Path(os.getenv("NEXORA_DB_PATH", str(DATA_DIR / "nexora.db")))

READ_ONLY_MODE = True
APP_VERSION = "3.0.0"
APP_NAME = "NEXORA AI"

DEFAULT_SETTINGS: Dict[str, Any] = {
    "monitoring_interval_sec": 2,
    "telemetry_mode": "hybrid",  # hybrid | simulated | psutil
    "read_only_mode": True,
    "demo_mode": True,
    "environment": "prod-us-east-1",
    "thresholds": {
        "cpu_warning": 70.0,
        "cpu_critical": 88.0,
        "memory_warning": 75.0,
        "memory_critical": 90.0,
        "disk_warning": 80.0,
        "disk_critical": 92.0,
        "network_warning_mbps": 180.0,
        "network_critical_mbps": 320.0,
        "api_latency_warning_ms": 350.0,
        "api_latency_critical_ms": 900.0,
        "error_rate_warning_pct": 2.0,
        "error_rate_critical_pct": 5.0,
    },
    "fault_tolerance": {
        "agent_timeout_sec": 5.0,
        "max_retries": 2,
        "retry_backoff_sec": 0.4,
        "enable_read_only_fallbacks": True,
    },
    "llm": {
        "provider": "local-grounded",  # local-grounded | openai | anthropic | gemini | ollama
        "model": "nexora-grounded-rules-v3",
        "api_key_configured": False,
        "endpoint": "",
        "temperature": 0.2,
    },
    "ui": {
        "density": "comfortable",
        "reduced_motion": False,
        "auto_scroll_logs": True,
        "refresh_rate_ms": 1000,
    },
}

SEVERITY_ORDER = {"Critical": 4, "High": 3, "Medium": 2, "Low": 1, "Clear": 0}
INCIDENT_CATEGORIES = [
    "CPU",
    "Memory",
    "Disk",
    "Network",
    "Application",
    "API",
    "Database",
    "Pipeline",
    "Dependency",
]

APPROVED_READ_ONLY_FALLBACKS = {
    "cpu_agent": "Cached CPU moving-average telemetry snapshot",
    "memory_agent": "Kernel/psutil RSS summary cache (read-only)",
    "disk_agent": "Last known volume utilization & IO wait baseline",
    "network_agent": "Socket counter delta fallback estimator",
    "process_log_agent": "Ring-buffer application log mirror",
    "api_agent": "Synthetic endpoint latency baseline",
    "pipeline_agent": "Last committed DAG stage checkpoint",
    "database_agent": "Read-only connection pool telemetry mirror",
    "service_health_agent": "Cached health probe quorum snapshot",
    "dependency_change_agent": "Immutable manifest diff snapshot",
    "verifier_agent": "Deterministic cross-evidence rule verifier",
}
