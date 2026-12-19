from __future__ import annotations

from typing import Any, Dict, List


def build_causal_graph(incident_id: str = "INC-1042") -> Dict[str, Any]:
    """Module 12: Interactive React Flow causal topology graph with highlighted critical failure path."""
    if incident_id == "INC-1041":
        nodes = [
            {"id": "chg-ttl", "type": "nexoraNode", "position": {"x": 40, "y": 140}, "data": {"label": "ConfigMap cfg-88", "subtype": "Change", "kind": "change", "status": "critical", "metric": "TTL 900s → 120s"}},
            {"id": "redis", "type": "nexoraNode", "position": {"x": 290, "y": 140}, "data": {"label": "redis-cache", "subtype": "Cache Cluster", "kind": "resource", "status": "warning", "metric": "Hit 94% → 61%"}},
            {"id": "analytics-api", "type": "nexoraNode", "position": {"x": 560, "y": 140}, "data": {"label": "analytics-api", "subtype": "FastAPI Service", "kind": "api", "status": "critical", "metric": "p95 645 ms"}},
            {"id": "pg-replica", "type": "nexoraNode", "position": {"x": 560, "y": 310}, "data": {"label": "postgres-replica", "subtype": "Database", "kind": "db", "status": "warning", "metric": "IOPS 2.4×"}},
            {"id": "bi-export", "type": "nexoraNode", "position": {"x": 290, "y": 310}, "data": {"label": "bi-scheduler", "subtype": "Pipeline", "kind": "pipeline", "status": "healthy", "metric": "4 jobs active"}},
            {"id": "inc-1041", "type": "nexoraNode", "position": {"x": 840, "y": 140}, "data": {"label": "INC-1041", "subtype": "Incident (High)", "kind": "incident", "status": "critical", "metric": "420 users"}},
        ]
        edges = [
            {"id": "e1", "source": "chg-ttl", "target": "redis", "critical": True, "label": "TTL drift"},
            {"id": "e2", "source": "redis", "target": "analytics-api", "critical": True, "label": "cache miss"},
            {"id": "e3", "source": "analytics-api", "target": "pg-replica", "critical": True, "label": "cold scans"},
            {"id": "e4", "source": "analytics-api", "target": "inc-1041", "critical": True, "label": "latency spike"},
            {"id": "e5", "source": "bi-export", "target": "analytics-api", "critical": False, "label": "read burst"},
        ]
        return {
            "incident_id": incident_id,
            "critical_path": ["ConfigMap cfg-88", "redis-cache", "analytics-api", "INC-1041"],
            "confidence": 74.0,
            "impact_users": 420,
            "impact_level": "HIGH",
            "owner_agent": "api_agent",
            "summary": "Cache TTL drift lowered hit rate from 94% to 61%, shifting heavy aggregate scans to postgres-replica.",
            "nodes": nodes,
            "edges": edges,
            "sparkline": [190, 210, 240, 310, 460, 580, 645, 610],
        }

    # Default / INC-1042 memory leak cascade graph
    nodes = [
        {"id": "group-edge", "type": "group", "position": {"x": 20, "y": 20}, "style": {"width": 250, "height": 200}, "data": {"label": "CHANGE & SOURCE"}},
        {"id": "rel-v214", "type": "nexoraNode", "position": {"x": 38, "y": 78}, "data": {"label": "Release v2.14.3", "subtype": "Deploy · 8f31c9a", "kind": "change", "status": "critical", "metric": "Unbounded cache"}},
        {"id": "worker-02", "type": "nexoraNode", "position": {"x": 310, "y": 78}, "data": {"label": "billing-worker-02", "subtype": "Worker Pod", "kind": "service", "status": "critical", "metric": "RSS 92.4% · 4 OOM"}},
        {"id": "mem-res", "type": "nexoraNode", "position": {"x": 310, "y": 265}, "data": {"label": "Heap / RSS Pool", "subtype": "System Resource", "kind": "resource", "status": "critical", "metric": "+184 MB/min"}},
        {"id": "api-gw", "type": "nexoraNode", "position": {"x": 600, "y": 78}, "data": {"label": "api-gateway", "subtype": "API Gateway", "kind": "api", "status": "critical", "metric": "p99 1,420 ms"}},
        {"id": "kafka-pipe", "type": "nexoraNode", "position": {"x": 600, "y": 265}, "data": {"label": "invoice-pipeline", "subtype": "Kafka ETL", "kind": "pipeline", "status": "warning", "metric": "Lag 18,420"}},
        {"id": "pg-primary", "type": "nexoraNode", "position": {"x": 310, "y": 420}, "data": {"label": "postgres-primary", "subtype": "Database (Ruled Out)", "kind": "db", "status": "healthy", "metric": "Pool 62/100"}},
        {"id": "redis", "type": "nexoraNode", "position": {"x": 45, "y": 295}, "data": {"label": "redis-cluster", "subtype": "Cache Node", "kind": "resource", "status": "healthy", "metric": "RTT 1.2 ms"}},
        {"id": "inc-node", "type": "nexoraNode", "position": {"x": 880, "y": 145}, "data": {"label": incident_id, "subtype": "Incident · Critical", "kind": "incident", "status": "critical", "metric": "1,480 users"}},
    ]
    edges = [
        {"id": "e1", "source": "rel-v214", "target": "worker-02", "critical": True, "label": "regression"},
        {"id": "e2", "source": "worker-02", "target": "mem-res", "critical": True, "label": "heap leak"},
        {"id": "e3", "source": "worker-02", "target": "api-gw", "critical": True, "label": "504 cascade"},
        {"id": "e4", "source": "worker-02", "target": "kafka-pipe", "critical": True, "label": "backpressure"},
        {"id": "e5", "source": "api-gw", "target": "inc-node", "critical": True, "label": "p99 surge"},
        {"id": "e6", "source": "kafka-pipe", "target": "inc-node", "critical": False, "label": "delay"},
        {"id": "e7", "source": "worker-02", "target": "pg-primary", "critical": False, "label": "nominal"},
        {"id": "e8", "source": "redis", "target": "worker-02", "critical": False, "label": "reads"},
    ]
    return {
        "incident_id": incident_id,
        "critical_path": ["Release v2.14.3", "billing-worker-02", "api-gateway", incident_id],
        "confidence": 91.0,
        "impact_users": 1480,
        "impact_level": "CRITICAL",
        "owner_agent": "memory_agent",
        "summary": "Unbounded InvoiceCache in v2.14.3 exhausted heap on billing-worker-02, triggering OOMKill restarts, API 504 timeouts, and Kafka consumer lag.",
        "nodes": nodes,
        "edges": edges,
        "sparkline": [210, 290, 410, 680, 920, 1210, 1420, 1380],
    }
