from __future__ import annotations

import math
from typing import Any, Dict, List

from ..database import load_settings


def detect_anomalies(sample: Dict[str, Any], history: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Module 4: Threshold + Z-score anomaly detection across CPU, Memory, Disk, Network, API."""
    settings = load_settings()
    th = settings.get("thresholds", {})
    anomalies: List[Dict[str, Any]] = []

    checks = [
        ("cpu", "CPU", sample.get("cpu", 0), th.get("cpu_warning", 70), th.get("cpu_critical", 88), "%"),
        ("memory", "Memory", sample.get("memory", 0), th.get("memory_warning", 75), th.get("memory_critical", 90), "%"),
        ("disk", "Disk", sample.get("disk", 0), th.get("disk_warning", 80), th.get("disk_critical", 92), "%"),
        ("network_in", "Network", sample.get("network_in", 0), th.get("network_warning_mbps", 180), th.get("network_critical_mbps", 320), " Mbps"),
        ("api_latency_ms", "API", sample.get("api_latency_ms", 0), th.get("api_latency_warning_ms", 350), th.get("api_latency_critical_ms", 900), " ms"),
        ("error_rate", "Application", sample.get("error_rate", 0), th.get("error_rate_warning_pct", 2.0), th.get("error_rate_critical_pct", 5.0), "%"),
    ]

    for key, label, val, warn, crit, unit in checks:
        vals = [float(h.get(key, 0)) for h in history[-25:] if h.get(key) is not None]
        z_score = 0.0
        mean = val
        if len(vals) >= 6:
            mean = sum(vals) / len(vals)
            var = sum((x - mean) ** 2 for x in vals) / len(vals)
            std = math.sqrt(var) or 1.0
            z_score = (val - mean) / std

        severity = None
        if val >= crit:
            severity = "Critical"
        elif val >= warn or z_score >= 3.0:
            severity = "High" if z_score >= 3.0 else "Medium"

        if severity:
            anomalies.append({
                "metric": key,
                "category": label,
                "value": round(float(val), 2),
                "baseline": round(float(mean), 2),
                "unit": unit,
                "z_score": round(z_score, 2),
                "threshold_warning": warn,
                "threshold_critical": crit,
                "severity": severity,
                "message": f"{label} anomaly: {val:.1f}{unit} (baseline {mean:.1f}{unit}, z={z_score:.2f})",
            })

    return anomalies
