from __future__ import annotations

from typing import Dict, List


CATEGORY_KEYWORDS = {
    "Memory": ["memory", "heap", "rss", "oom", "gc", "leak", "exit code 137"],
    "CPU": ["cpu", "throttle", "scheduler", "thread", "saturation", "compute"],
    "Disk": ["disk", "io wait", "iops", "inode", "storage", "nvme", "volume"],
    "Network": ["network", "dns", "packet", "tcp", "rtt", "socket", "retransmit"],
    "Database": ["database", "postgres", "sql", "connection pool", "lock", "replica", "query"],
    "Pipeline": ["pipeline", "kafka", "etl", "dag", "consumer lag", "queue", "backpressure"],
    "API": ["api", "latency", "504", "502", "5xx", "endpoint", "timeout", "gateway"],
    "Dependency": ["deploy", "release", "commit", "config", "dependency", "schema", "drift"],
    "Application": ["exception", "crash", "restart", "error rate", "application"],
}

AGENT_ROUTING_MAP = {
    "Memory": ["memory_agent", "process_log_agent", "service_health_agent", "dependency_change_agent", "api_agent", "verifier_agent"],
    "CPU": ["cpu_agent", "process_log_agent", "service_health_agent", "api_agent", "verifier_agent"],
    "Disk": ["disk_agent", "process_log_agent", "database_agent", "service_health_agent", "verifier_agent"],
    "Network": ["network_agent", "api_agent", "service_health_agent", "verifier_agent"],
    "Database": ["database_agent", "api_agent", "pipeline_agent", "dependency_change_agent", "verifier_agent"],
    "Pipeline": ["pipeline_agent", "memory_agent", "database_agent", "process_log_agent", "verifier_agent"],
    "API": ["api_agent", "service_health_agent", "database_agent", "dependency_change_agent", "verifier_agent"],
    "Dependency": ["dependency_change_agent", "service_health_agent", "api_agent", "process_log_agent", "verifier_agent"],
    "Application": ["process_log_agent", "service_health_agent", "api_agent", "memory_agent", "verifier_agent"],
}


def classify_incident(title: str, description: str, metric_hint: str = "") -> Dict[str, object]:
    """Module 5: Classify incident category, severity, and adaptive agent routing plan (Module 19)."""
    text = f"{title} {description} {metric_hint}".lower()
    scores: Dict[str, int] = {}
    for cat, words in CATEGORY_KEYWORDS.items():
        scores[cat] = sum(1 for w in words if w in text)
    best_cat = max(scores, key=lambda c: scores[c])
    if scores[best_cat] == 0:
        best_cat = "Application"

    if any(w in text for w in ["oom", "critical", "cascade", "outage", "exit code 137", "504", "exhaustion"]):
        severity = "Critical"
    elif any(w in text for w in ["high", "spike", "lag", "timeout", "degraded"]):
        severity = "High"
    elif any(w in text for w in ["warning", "elevated", "delay", "retry"]):
        severity = "Medium"
    else:
        severity = "Low"

    agents: List[str] = AGENT_ROUTING_MAP.get(best_cat, ["process_log_agent", "service_health_agent", "verifier_agent"])
    return {
        "category": best_cat,
        "severity": severity,
        "recommended_agents": agents,
        "primary_agent": agents[0],
        "scores": scores,
    }
