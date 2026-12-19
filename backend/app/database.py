from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from contextlib import contextmanager

from .config import DB_PATH, DEFAULT_SETTINGS

_lock = threading.RLock()


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_conn():
    with _lock:
        conn = sqlite3.connect(str(DB_PATH), timeout=15, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()


def init_db() -> None:
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS metrics_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                cpu REAL NOT NULL,
                memory REAL NOT NULL,
                disk REAL NOT NULL,
                network_in REAL NOT NULL,
                network_out REAL NOT NULL,
                api_latency_ms REAL NOT NULL,
                error_rate REAL NOT NULL,
                requests_per_sec REAL NOT NULL,
                health_score REAL NOT NULL,
                source TEXT NOT NULL DEFAULT 'hybrid',
                is_simulated INTEGER NOT NULL DEFAULT 1
            );
            CREATE INDEX IF NOT EXISTS idx_metrics_ts ON metrics_history(timestamp);

            CREATE TABLE IF NOT EXISTS logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                level TEXT NOT NULL,
                source TEXT NOT NULL,
                service TEXT NOT NULL,
                agent_id TEXT,
                message TEXT NOT NULL,
                metadata TEXT DEFAULT '{}'
            );
            CREATE INDEX IF NOT EXISTS idx_logs_ts ON logs(timestamp);

            CREATE TABLE IF NOT EXISTS incidents (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                category TEXT NOT NULL,
                severity TEXT NOT NULL,
                status TEXT NOT NULL,
                affected_component TEXT NOT NULL,
                affected_services TEXT NOT NULL DEFAULT '[]',
                detected_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                resolved_at TEXT,
                assigned_agent TEXT NOT NULL,
                root_cause_status TEXT NOT NULL,
                root_cause_summary TEXT,
                confidence_score REAL DEFAULT 0,
                impact_users INTEGER DEFAULT 0,
                total_alerts INTEGER DEFAULT 1,
                symptoms TEXT NOT NULL DEFAULT '[]',
                recommended_steps TEXT NOT NULL DEFAULT '[]',
                missing_evidence TEXT NOT NULL DEFAULT '[]',
                verification_notes TEXT,
                is_demo INTEGER NOT NULL DEFAULT 0,
                is_historical INTEGER NOT NULL DEFAULT 0,
                tags TEXT NOT NULL DEFAULT '[]'
            );

            CREATE TABLE IF NOT EXISTS agents (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                role TEXT NOT NULL,
                description TEXT NOT NULL,
                category TEXT NOT NULL,
                color TEXT NOT NULL,
                status TEXT NOT NULL,
                progress INTEGER NOT NULL DEFAULT 0,
                current_task TEXT,
                latest_finding TEXT,
                last_activity TEXT,
                last_success_at TEXT,
                avg_response_ms REAL DEFAULT 120,
                load_pct REAL DEFAULT 12,
                failure_count INTEGER DEFAULT 0,
                total_runs INTEGER DEFAULT 0,
                availability_pct REAL DEFAULT 99.9,
                is_supervisor INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS agent_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                incident_id TEXT,
                agent_id TEXT NOT NULL,
                task TEXT NOT NULL,
                status TEXT NOT NULL,
                started_at TEXT NOT NULL,
                completed_at TEXT,
                duration_ms REAL DEFAULT 0,
                retries INTEGER DEFAULT 0,
                used_fallback INTEGER DEFAULT 0,
                finding TEXT,
                confidence REAL DEFAULT 0,
                metadata TEXT DEFAULT '{}'
            );

            CREATE TABLE IF NOT EXISTS evidence (
                id TEXT PRIMARY KEY,
                incident_id TEXT,
                timestamp TEXT NOT NULL,
                source TEXT NOT NULL,
                source_type TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                relevance REAL NOT NULL DEFAULT 0.5,
                agent_id TEXT,
                service TEXT,
                severity TEXT DEFAULT 'Info',
                payload TEXT NOT NULL DEFAULT '{}',
                tags TEXT NOT NULL DEFAULT '[]'
            );
            CREATE INDEX IF NOT EXISTS idx_evidence_inc ON evidence(incident_id);

            CREATE TABLE IF NOT EXISTS hypotheses (
                id TEXT PRIMARY KEY,
                incident_id TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                agent_id TEXT NOT NULL,
                confidence REAL NOT NULL DEFAULT 0,
                support_score REAL NOT NULL DEFAULT 0,
                contradict_score REAL NOT NULL DEFAULT 0,
                supporting_evidence_ids TEXT NOT NULL DEFAULT '[]',
                contradicting_evidence_ids TEXT NOT NULL DEFAULT '[]',
                verification_status TEXT NOT NULL DEFAULT 'Pending',
                is_selected INTEGER NOT NULL DEFAULT 0,
                reasoning TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS replay_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                incident_id TEXT NOT NULL,
                timestamp TEXT NOT NULL,
                step_index INTEGER NOT NULL,
                lane TEXT NOT NULL,
                event_type TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                severity TEXT DEFAULT 'Info',
                agent_id TEXT,
                duration_ms INTEGER DEFAULT 400,
                metadata TEXT DEFAULT '{}'
            );
            CREATE INDEX IF NOT EXISTS idx_replay_inc ON replay_events(incident_id);

            CREATE TABLE IF NOT EXISTS changes (
                id TEXT PRIMARY KEY,
                timestamp TEXT NOT NULL,
                change_type TEXT NOT NULL,
                service TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                author TEXT NOT NULL,
                version TEXT,
                diff_summary TEXT,
                risk_level TEXT DEFAULT 'Low',
                linked_incident_id TEXT,
                metadata TEXT DEFAULT '{}'
            );

            CREATE TABLE IF NOT EXISTS audit_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                event_type TEXT NOT NULL,
                severity TEXT NOT NULL,
                agent_id TEXT,
                incident_id TEXT,
                component TEXT NOT NULL,
                message TEXT NOT NULL,
                retries INTEGER DEFAULT 0,
                fallback_used INTEGER DEFAULT 0,
                fallback_detail TEXT,
                duration_ms REAL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'Recorded',
                metadata TEXT DEFAULT '{}'
            );

            CREATE TABLE IF NOT EXISTS reports (
                id TEXT PRIMARY KEY,
                incident_id TEXT NOT NULL,
                title TEXT NOT NULL,
                format TEXT NOT NULL,
                created_at TEXT NOT NULL,
                confidence_score REAL DEFAULT 0,
                root_cause TEXT,
                content_json TEXT NOT NULL,
                content_html TEXT NOT NULL,
                size_bytes INTEGER DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS chat_conversations (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS chat_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                citations TEXT NOT NULL DEFAULT '[]',
                meta TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL,
                FOREIGN KEY(conversation_id) REFERENCES chat_conversations(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS ingested_signals (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                source TEXT NOT NULL,
                signal_type TEXT NOT NULL,
                severity TEXT NOT NULL,
                service TEXT,
                message TEXT NOT NULL,
                validated INTEGER NOT NULL DEFAULT 1,
                payload TEXT DEFAULT '{}'
            );
            """
        )

    _seed_if_empty()


def load_settings() -> Dict[str, Any]:
    with get_conn() as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = 'app_settings'").fetchone()
        if row:
            try:
                saved = json.loads(row["value"])
                merged = json.loads(json.dumps(DEFAULT_SETTINGS))
                for k, v in saved.items():
                    if isinstance(v, dict) and isinstance(merged.get(k), dict):
                        merged[k].update(v)
                    else:
                        merged[k] = v
                merged["read_only_mode"] = True  # Hard enforced
                return merged
            except Exception:
                pass
    save_settings(DEFAULT_SETTINGS)
    return json.loads(json.dumps(DEFAULT_SETTINGS))


def save_settings(settings: Dict[str, Any]) -> Dict[str, Any]:
    settings["read_only_mode"] = True
    now = utc_now_iso()
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO settings(key, value, updated_at) VALUES('app_settings', ?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
            (json.dumps(settings), now),
        )
    return settings


def _seed_if_empty() -> None:
    with get_conn() as conn:
        count = conn.execute("SELECT COUNT(*) as c FROM agents").fetchone()["c"]
        if count > 0:
            return

    now = datetime.now(timezone.utc)

    # Seed settings
    save_settings(DEFAULT_SETTINGS)

    agents_seed = [
        (
            "supervisor", "Supervisor Agent", "Orchestrator",
            "Coordinates all 11 specialist agents, assigns adaptive tasks, reconciles hypotheses, and synthesizes the verified diagnosis.",
            "Orchestration", "#6366F1", "Active", 100,
            "Monitoring telemetry streams & incident queues",
            "2 active incidents tracked; INC-1042 under active root-cause verification",
            (now - timedelta(seconds=8)).isoformat(), (now - timedelta(seconds=8)).isoformat(),
            94, 42, 0, 148, 99.98, 1
        ),
        (
            "cpu_agent", "CPU Agent", "Compute Diagnostics",
            "Detects CPU spikes, scheduler saturation, runaway threads, and thermal/throttling anomalies.",
            "Infrastructure", "#22D3EE", "Idle", 100,
            "Watching host & worker pool CPU trends",
            "Baseline CPU utilization nominal at 44–56%; minor burst on worker-03",
            (now - timedelta(seconds=24)).isoformat(), (now - timedelta(seconds=24)).isoformat(),
            112, 28, 0, 84, 99.9, 0
        ),
        (
            "memory_agent", "Memory Agent", "Heap & RSS Analyst",
            "Profiles memory leaks, OOM risks, page cache churn, and GC pause escalations across services.",
            "Infrastructure", "#8B5CF6", "Investigating", 86,
            "Tracing RSS climb on billing-worker-02 (INC-1042)",
            "Sustained +184 MB/min RSS growth after release v2.14.3 cache refactor",
            (now - timedelta(seconds=4)).isoformat(), (now - timedelta(seconds=12)).isoformat(),
            138, 76, 0, 91, 99.85, 0
        ),
        (
            "disk_agent", "Disk Agent", "Storage & I/O Analyst",
            "Monitors volume utilization, inode exhaustion, IOPS contention, and WAL write latency.",
            "Infrastructure", "#F59E0B", "Idle", 100,
            "Monitoring NVMe I/O wait & partition growth",
            "Disk usage 64.2% with steady +0.18%/day trend; no saturation detected",
            (now - timedelta(seconds=38)).isoformat(), (now - timedelta(seconds=38)).isoformat(),
            105, 19, 1, 63, 99.2, 0
        ),
        (
            "network_agent", "Network Agent", "Packet & Flow Analyst",
            "Tracks throughput spikes, TCP retransmits, DNS timeouts, and cross-zone latency anomalies.",
            "Infrastructure", "#38BDF8", "Idle", 100,
            "Analyzing ingress/egress flow deltas",
            "Cross-AZ RTT nominal at 1.9 ms; 0.04% packet retransmit rate",
            (now - timedelta(seconds=31)).isoformat(), (now - timedelta(seconds=31)).isoformat(),
            119, 22, 0, 77, 99.95, 0
        ),
        (
            "process_log_agent", "Process & Log Agent", "Runtime Log Correlator",
            "Correlates abnormal process restarts, stack traces, GC warnings, and structured error bursts.",
            "Runtime", "#D946EF", "Completed", 100,
            "Log signature clustering complete for INC-1042",
            "Identified 142 OutOfMemory / GC overhead warnings correlated with batch_invoice_job",
            (now - timedelta(seconds=16)).isoformat(), (now - timedelta(seconds=16)).isoformat(),
            162, 54, 0, 102, 99.8, 0
        ),
        (
            "api_agent", "API Agent", "Endpoint Latency Analyst",
            "Analyzes p95/p99 latency curves, HTTP 5xx spikes, timeout cascades, and retry storms.",
            "Application", "#3B82F6", "Completed", 100,
            "Correlating gateway 504 timeouts with upstream worker health",
            "p99 latency surged 210ms → 1,420ms on /v2/invoices/reconcile",
            (now - timedelta(seconds=19)).isoformat(), (now - timedelta(seconds=19)).isoformat(),
            127, 48, 0, 88, 99.92, 0
        ),
        (
            "pipeline_agent", "Pipeline Agent", "ETL & DAG Inspector",
            "Inspects batch jobs, streaming lag, queue backpressure, and failed DAG stage retries.",
            "Data & Pipelines", "#F97316", "Active", 72,
            "Evaluating Kafka consumer lag on invoice-events topic",
            "Consumer lag grew from 120 to 18,420 messages following worker restarts",
            (now - timedelta(seconds=11)).isoformat(), (now - timedelta(seconds=28)).isoformat(),
            149, 63, 1, 59, 98.9, 0
        ),
        (
            "database_agent", "Database Agent", "Query & Pool Diagnostics",
            "Monitors read-only query latency, lock contention, pool exhaustion, and replica lag.",
            "Data & Pipelines", "#10B981", "Idle", 100,
            "Observing postgres-primary read-only metrics",
            "DB CPU 39%, connection pool 62/100; ruling out primary DB saturation",
            (now - timedelta(seconds=42)).isoformat(), (now - timedelta(seconds=42)).isoformat(),
            154, 24, 0, 72, 99.7, 0
        ),
        (
            "service_health_agent", "Service Health Agent", "Quorum & Probe Monitor",
            "Aggregates liveness/readiness probes, pod restarts, and circuit-breaker transitions.",
            "Reliability", "#22C55E", "Completed", 100,
            "Validated pod restart matrix across 8 microservices",
            "billing-worker-02 restarted 4 times in 18m with exit code 137 (OOMKilled)",
            (now - timedelta(seconds=14)).isoformat(), (now - timedelta(seconds=14)).isoformat(),
            98, 31, 0, 118, 99.99, 0
        ),
        (
            "dependency_change_agent", "Dependency & Change Agent", "Change Diff Correlator",
            "Matches deployments, config toggles, schema migrations, and dependency drifts to incident start times.",
            "Reliability", "#EAB308", "Completed", 100,
            "Mapped deployment v2.14.3 timeline to anomaly onset",
            "Release v2.14.3 deployed 11m before onset; enabled unbounded in-memory invoice cache",
            (now - timedelta(seconds=20)).isoformat(), (now - timedelta(seconds=20)).isoformat(),
            134, 38, 0, 64, 99.6, 0
        ),
        (
            "verifier_agent", "Verifier Agent", "Confidence & Audit Engine",
            "Cross-examines agent findings against raw evidence, scores competing hypotheses, and flags missing evidence.",
            "Verification", "#EF4444", "Active", 92,
            "Cross-verifying Hypothesis H1 vs H2 for INC-1042",
            "H1 verified at 91% confidence; H2 (DB lock contention) contradicted by pool metrics",
            (now - timedelta(seconds=6)).isoformat(), (now - timedelta(seconds=15)).isoformat(),
            141, 68, 0, 95, 99.94, 0
        ),
    ]

    with get_conn() as conn:
        conn.executemany(
            """
            INSERT INTO agents (
                id, name, role, description, category, color, status, progress,
                current_task, latest_finding, last_activity, last_success_at,
                avg_response_ms, load_pct, failure_count, total_runs, availability_pct, is_supervisor
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            agents_seed,
        )

        # Seed 60 points of historical metrics
        metrics_rows = []
        import math
        for i in range(60):
            ts = (now - timedelta(minutes=(60 - i) * 2)).isoformat()
            wave = math.sin(i * 0.25)
            spike = 22.0 if 46 <= i <= 54 else (10.0 if i > 54 else 0.0)
            cpu = round(42 + wave * 9 + spike * 0.7 + (i % 5) * 1.1, 1)
            mem = round(58 + i * 0.26 + spike * 0.85, 1)
            mem = min(mem, 94.5)
            disk = round(61.5 + i * 0.045, 1)
            net_in = round(92 + math.cos(i * 0.3) * 24 + spike * 2.1, 1)
            net_out = round(64 + math.sin(i * 0.22) * 16 + spike * 1.4, 1)
            lat = round(165 + max(0, wave) * 45 + spike * 42, 1)
            err = round(0.4 + (spike * 0.19) + (0.1 if i % 9 == 0 else 0), 2)
            rps = round(1240 + wave * 180 - spike * 12, 0)
            health = round(max(42, min(99, 100 - (max(0, cpu - 65) * 0.5 + max(0, mem - 72) * 1.1 + err * 2.5))), 1)
            metrics_rows.append((ts, cpu, mem, disk, net_in, net_out, lat, err, rps, health, "simulated", 1))
        conn.executemany(
            """
            INSERT INTO metrics_history (
                timestamp, cpu, memory, disk, network_in, network_out,
                api_latency_ms, error_rate, requests_per_sec, health_score, source, is_simulated
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            metrics_rows,
        )

        # Seed incidents (2 active, 1 investigating, 3 historical resolved)
        incidents_seed = [
            (
                "INC-1042",
                "Billing Worker Memory Leak Cascading to API Timeouts",
                "Sustained RSS growth in billing-worker-02 triggered repeated OOMKill restarts (exit code 137), elevating /v2/invoices/reconcile p99 latency to 1,420ms and inflating Kafka consumer lag.",
                "Memory", "Critical", "Investigating", "billing-worker-02",
                json.dumps(["billing-worker-02", "api-gateway", "invoice-pipeline", "kafka-consumer"]),
                (now - timedelta(minutes=24)).isoformat(), (now - timedelta(minutes=1)).isoformat(), None,
                "memory_agent", "Verified",
                "Unbounded in-memory invoice cache introduced in release v2.14.3 caused heap exhaustion, 4 OOMKill restarts, API 504 timeouts, and pipeline backpressure.",
                91.0, 1480, 18,
                json.dumps([
                    "RSS memory rose from 58% to 92.4% at +184 MB/min",
                    "4 container restarts with exit code 137 (OOMKilled)",
                    "p99 latency on /v2/invoices/reconcile spiked 6.7×",
                    "Kafka invoice-events consumer lag reached 18,420 messages",
                ]),
                json.dumps([
                    "Inspect InvoiceCache eviction policy introduced in commit 8f31c9a (v2.14.3)",
                    "Review heap dump snapshots in read-only artifact storage",
                    "Validate safe rollback plan with service owner before manual execution",
                    "Add memory-growth anomaly alert threshold at +60 MB/min sustained for 5m",
                    "Monitor Kafka consumer catch-up rate after manual mitigation",
                ]),
                json.dumps([
                    "Live JVM/runtime allocation flamegraph unavailable (read-only agent scope)",
                ]),
                "Cross-verified by Verifier Agent using 6 independent evidence records across Memory, Process/Log, API, Service Health, and Change streams.",
                1, 0, json.dumps(["memory-leak", "oom", "release-regression", "cascade"])
            ),
            (
                "INC-1041",
                "Elevated Latency on Analytics Aggregation Endpoint",
                "Read-heavy analytics queries produced intermittent 95th percentile spikes above 620ms during peak reporting window.",
                "API", "High", "Active", "analytics-api",
                json.dumps(["analytics-api", "postgres-replica", "redis-cache"]),
                (now - timedelta(minutes=52)).isoformat(), (now - timedelta(minutes=9)).isoformat(), None,
                "api_agent", "In Progress",
                "Preliminary correlation points to cold Redis cache eviction following TTL policy drift on reporting aggregates.",
                74.0, 420, 7,
                json.dumps([
                    "p95 latency rose from 180ms to 645ms on /api/v2/reports/aggregate",
                    "Redis cache hit ratio dropped from 94% to 61%",
                    "Replica read IOPS increased 2.4× during burst",
                ]),
                json.dumps([
                    "Verify cache TTL configuration diff in deployment manifest",
                    "Check slow query log for missing composite index on created_at",
                    "Confirm scheduled BI export concurrency window",
                ]),
                json.dumps([
                    "Redis keyspace eviction histogram partially truncated",
                    "Change history for analytics-api configmap pending sync",
                ]),
                "Hypothesis partially supported; awaiting complete Redis eviction histogram.",
                1, 0, json.dumps(["latency", "cache-miss", "analytics"])
            ),
            (
                "INC-1039",
                "Transient DNS Lookup Delays in Worker Zone B",
                "Brief 4-minute increase in CoreDNS lookup times caused retried outbound webhook deliveries.",
                "Network", "Medium", "Resolved", "coredns-zone-b",
                json.dumps(["coredns-zone-b", "webhook-dispatcher"]),
                (now - timedelta(hours=18)).isoformat(), (now - timedelta(hours=17, minutes=40)).isoformat(),
                (now - timedelta(hours=17, minutes=40)).isoformat(),
                "network_agent", "Verified",
                "Node-level conntrack table briefly hit 86% during concurrent webhook fan-out burst.",
                83.0, 190, 5,
                json.dumps(["DNS p99 peaked at 410ms", "Outbound webhook retries increased 3.1×"]),
                json.dumps(["Review conntrack sizing and webhook concurrency cap"]),
                json.dumps([]),
                "Confirmed via network flow deltas and CoreDNS latency logs.",
                1, 1, json.dumps(["dns", "network", "webhooks"])
            ),
            (
                "INC-1036",
                "Checkout Worker Heap Exhaustion After Batch Release",
                "Memory growth in checkout-worker following unbounded session object retention caused cascading 502 errors.",
                "Memory", "Critical", "Resolved", "checkout-worker",
                json.dumps(["checkout-worker", "api-gateway", "session-store"]),
                (now - timedelta(days=4)).isoformat(), (now - timedelta(days=4) + timedelta(minutes=38)).isoformat(),
                (now - timedelta(days=4) + timedelta(minutes=38)).isoformat(),
                "memory_agent", "Verified",
                "Unbounded LRU map added during v2.11.0 caused steady RSS growth and OOMKilled restarts.",
                94.0, 2210, 24,
                json.dumps(["RSS rose +210 MB/min", "OOMKill exit code 137", "API 502 errors spiked"]),
                json.dumps(["Enforce bounded cache size in CI memory regression suite"]),
                json.dumps([]),
                "Historical incident retained in Incident Memory for similarity matching.",
                0, 1, json.dumps(["memory-leak", "oom", "release-regression"])
            ),
            (
                "INC-1031",
                "Postgres Connection Pool Saturation During ETL Backfill",
                "Unthrottled historical backfill consumed 98/100 primary DB connections, starving order-service writes.",
                "Database", "High", "Resolved", "postgres-primary",
                json.dumps(["postgres-primary", "order-service", "etl-backfill"]),
                (now - timedelta(days=9)).isoformat(), (now - timedelta(days=9) + timedelta(minutes=45)).isoformat(),
                (now - timedelta(days=9) + timedelta(minutes=45)).isoformat(),
                "database_agent", "Verified",
                "Backfill job bypassed read replica routing and saturated primary write pool.",
                89.0, 860, 14,
                json.dumps(["Active connections hit 98/100", "Wait queue exceeded 42 requests"]),
                json.dumps(["Isolate ETL jobs to dedicated replica pool with strict cap"]),
                json.dumps([]),
                "Verified against pg_stat_activity historical snapshot.",
                0, 1, json.dumps(["database", "connection-pool", "etl"])
            ),
            (
                "INC-1027",
                "Disk I/O Wait Spike on Log Archiver Node",
                "Compression cron job overlapped with peak traffic on logger-04 causing elevated IO wait.",
                "Disk", "Low", "Resolved", "logger-04",
                json.dumps(["logger-04", "log-collector"]),
                (now - timedelta(days=14)).isoformat(), (now - timedelta(days=14) + timedelta(minutes=30)).isoformat(),
                (now - timedelta(days=14) + timedelta(minutes=30)).isoformat(),
                "disk_agent", "Verified",
                "Overlapping gzip compression job spiked disk queue depth to 18.",
                87.0, 0, 3,
                json.dumps(["IO wait reached 31%", "Queue depth 18 on /var/log volume"]),
                json.dumps(["Stagger log compression schedule to off-peak UTC hours"]),
                json.dumps([]),
                "Resolved after schedule adjustment.",
                0, 1, json.dumps(["disk", "io-wait", "cron"])
            ),
        ]
        conn.executemany(
            """
            INSERT INTO incidents (
                id, title, description, category, severity, status, affected_component,
                affected_services, detected_at, updated_at, resolved_at, assigned_agent,
                root_cause_status, root_cause_summary, confidence_score, impact_users,
                total_alerts, symptoms, recommended_steps, missing_evidence,
                verification_notes, is_demo, is_historical, tags
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            incidents_seed,
        )

        # Seed Evidence Ledger for INC-1042 & INC-1041
        evidence_seed = [
            ("EV-201", "INC-1042", (now - timedelta(minutes=22)).isoformat(), "memory_agent", "metric",
             "RSS Memory Climbed 58% → 92.4%", "Sustained linear heap growth of +184 MB/min detected on billing-worker-02 with zero post-GC reclamation.", 0.96, "memory_agent", "billing-worker-02", "Critical",
             json.dumps({"pod": "billing-worker-02", "rss_start_mb": 2380, "rss_peak_mb": 3790, "limit_mb": 4096, "growth_rate_mb_min": 184}), json.dumps(["memory", "oom", "metric"])),
            ("EV-202", "INC-1042", (now - timedelta(minutes=19)).isoformat(), "dependency_change_agent", "change",
             "Release v2.14.3 Deployed 11m Before Onset", "Commit 8f31c9a refactored InvoiceCache from bounded LRU (10k entries) to unbounded HashMap for faster batch lookup.", 0.94, "dependency_change_agent", "billing-worker-02", "High",
             json.dumps({"release": "v2.14.3", "commit": "8f31c9a", "author": "billing-platform-bot", "file": "services/billing/cache/invoice_cache.py", "diff": "removed maxsize=10000 eviction guard"}), json.dumps(["deploy", "regression", "change"])),
            ("EV-203", "INC-1042", (now - timedelta(minutes=16)).isoformat(), "process_log_agent", "log",
             "142 GC Overhead & OutOfMemory Warnings", "Clustered application logs show repeated 'Allocation failure' and 'GC pause > 2.4s' in batch_invoice_job thread.", 0.91, "process_log_agent", "billing-worker-02", "Critical",
             json.dumps({"count": 142, "window_min": 18, "sample": "ERROR [batch_invoice_job] Memory pressure critical: retained_entries=482910 heap=94.1%"}), json.dumps(["logs", "gc", "oom"])),
            ("EV-204", "INC-1042", (now - timedelta(minutes=14)).isoformat(), "service_health_agent", "event",
             "4 Pod Restarts (Exit Code 137 — OOMKilled)", "Kubernetes-style read-only event stream recorded 4 sequential OOMKilled terminations over 18 minutes.", 0.93, "service_health_agent", "billing-worker-02", "Critical",
             json.dumps({"restarts": 4, "exit_code": 137, "reason": "OOMKilled", "last_restart_ago_sec": 190}), json.dumps(["restart", "oomkill"])),
            ("EV-205", "INC-1042", (now - timedelta(minutes=12)).isoformat(), "api_agent", "api",
             "Gateway p99 Latency Spiked 210ms → 1,420ms", "Upstream timeouts on /v2/invoices/reconcile drove HTTP 504 rate from 0.2% to 6.8%.", 0.88, "api_agent", "api-gateway", "High",
             json.dumps({"endpoint": "/v2/invoices/reconcile", "p99_before_ms": 210, "p99_now_ms": 1420, "http_504_pct": 6.8}), json.dumps(["api", "latency", "504"])),
            ("EV-206", "INC-1042", (now - timedelta(minutes=10)).isoformat(), "pipeline_agent", "pipeline",
             "Kafka Consumer Lag Surged to 18,420 Messages", "invoice-events consumer group stalled during worker restart cycles, causing downstream ETL delay.", 0.82, "pipeline_agent", "invoice-pipeline", "High",
             json.dumps({"topic": "invoice-events", "lag_before": 120, "lag_now": 18420, "partition_stalled": 3}), json.dumps(["kafka", "pipeline", "lag"])),
            ("EV-207", "INC-1042", (now - timedelta(minutes=9)).isoformat(), "database_agent", "db",
             "Primary Postgres Pool Nominal (62/100)", "Database CPU steady at 39% and zero lock-wait spikes observed; contradicts DB saturation hypothesis.", 0.86, "database_agent", "postgres-primary", "Info",
             json.dumps({"cpu_pct": 39.2, "connections_used": 62, "connections_max": 100, "lock_waits": 0, "replica_lag_ms": 14}), json.dumps(["db", "contradicting", "healthy"])),
            ("EV-208", "INC-1041", (now - timedelta(minutes=45)).isoformat(), "api_agent", "api",
             "Analytics Endpoint p95 Latency Rose to 645ms", "Aggregation endpoint slowed during peak BI reporting interval.", 0.84, "api_agent", "analytics-api", "High",
             json.dumps({"endpoint": "/api/v2/reports/aggregate", "p95_ms": 645, "baseline_ms": 180}), json.dumps(["api", "latency"])),
            ("EV-209", "INC-1041", (now - timedelta(minutes=41)).isoformat(), "database_agent", "db",
             "Replica Read IOPS Increased 2.4×", "Cold cache misses pushed additional analytical scans to postgres-replica.", 0.78, "database_agent", "postgres-replica", "Warning",
             json.dumps({"iops_multiplier": 2.4, "cache_hit_ratio_pct": 61}), json.dumps(["db", "cache"])),
        ]
        conn.executemany(
            """
            INSERT INTO evidence (
                id, incident_id, timestamp, source, source_type, title, description,
                relevance, agent_id, service, severity, payload, tags
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            evidence_seed,
        )

        # Seed Hypotheses for INC-1042 (Hypothesis Tournament)
        hyps_seed = [
            ("HYP-01", "INC-1042",
             "Unbounded In-Memory Cache Leak from Release v2.14.3",
             "Removal of maxsize eviction guard in InvoiceCache caused steady heap retention, OOMKill loops, upstream API 504s, and Kafka lag.",
             "memory_agent", 91.0, 94.0, 4.0,
             json.dumps(["EV-201", "EV-202", "EV-203", "EV-204", "EV-205", "EV-206"]),
             json.dumps([]),
             "Verified", 1,
             "Matches release timestamp (-11m before onset), RSS slope, GC overhead logs, exit code 137 restarts, and historical precedent INC-1036 (88% match).",
             (now - timedelta(minutes=13)).isoformat()),
            ("HYP-02", "INC-1042",
             "Primary Database Lock Contention / Pool Exhaustion",
             "Slow billing transactions could hold DB connections and trigger API timeout pile-ups.",
             "database_agent", 18.0, 22.0, 86.0,
             json.dumps(["EV-205"]),
             json.dumps(["EV-207"]),
             "Refuted", 0,
             "Contradicted by EV-207: postgres-primary CPU is 39.2%, pool is 62/100, and zero lock waits occurred.",
             (now - timedelta(minutes=12)).isoformat()),
            ("HYP-03", "INC-1042",
             "Kafka Broker Network Partition Causing Retry Storm",
             "A broker hiccup could stall invoice-events consumption and exhaust worker memory with buffered retries.",
             "pipeline_agent", 34.0, 38.0, 52.0,
             json.dumps(["EV-206"]),
             json.dumps(["EV-201", "EV-202"]),
             "Unlikely", 0,
             "Consumer lag rose *after* the first OOMKill restart; network agent confirmed nominal 1.9ms cross-AZ RTT.",
             (now - timedelta(minutes=11)).isoformat()),
            ("HYP-04", "INC-1041",
             "Redis Cache TTL Drift Causing Cold Read Storm",
             "Shortened cache TTL lowered hit rate from 94% to 61%, pushing aggregation load to postgres-replica.",
             "api_agent", 74.0, 76.0, 12.0,
             json.dumps(["EV-208", "EV-209"]),
             json.dumps([]),
             "Investigating", 1,
             "Supported by IOPS spike and hit-ratio drop; awaiting Redis eviction histogram to reach Verified threshold.",
             (now - timedelta(minutes=30)).isoformat()),
        ]
        conn.executemany(
            """
            INSERT INTO hypotheses (
                id, incident_id, title, description, agent_id, confidence,
                support_score, contradict_score, supporting_evidence_ids,
                contradicting_evidence_ids, verification_status, is_selected,
                reasoning, created_at
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            hyps_seed,
        )

        # Seed Changes (What Changed)
        changes_seed = [
            ("CHG-301", (now - timedelta(minutes=35)).isoformat(), "code", "billing-worker-02",
             "Release v2.14.3 — InvoiceCache Refactor",
             "Replaced bounded LRU cache (maxsize=10000) with unbounded dictionary cache to reduce lock contention during batch billing.",
             "billing-platform-bot", "v2.14.3", "- lru_cache(maxsize=10000)\n+ self._cache = {}  # unbounded",
             "High", "INC-1042", json.dumps({"commit": "8f31c9a", "pr": "#2184"})),
            ("CHG-302", (now - timedelta(minutes=68)).isoformat(), "config", "analytics-api",
             "Updated Report Cache TTL ConfigMap",
             "Reduced default Redis aggregate cache TTL from 900s to 120s for fresher executive dashboards.",
             "maya.chen", "cfg-88", "- CACHE_TTL_SEC=900\n+ CACHE_TTL_SEC=120",
             "Medium", "INC-1041", json.dumps({"env": "prod-us-east-1"})),
            ("CHG-303", (now - timedelta(hours=5)).isoformat(), "service", "api-gateway",
             "Auto-scaler maxReplicas bumped 8 → 12",
             "Prepared API gateway tier for end-of-month invoicing volume.",
             "ops-automation", "rev-42", "- maxReplicas: 8\n+ maxReplicas: 12",
             "Low", None, json.dumps({})),
            ("CHG-304", (now - timedelta(hours=19)).isoformat(), "api", "webhook-dispatcher",
             "Webhook batch fan-out increased to 64 concurrent",
             "Increased outbound concurrency which briefly stressed CoreDNS conntrack on Zone B.",
             "dev-rel-team", "v1.9.1", "- MAX_FANOUT=24\n+ MAX_FANOUT=64",
             "Medium", "INC-1039", json.dumps({})),
            ("CHG-305", (now - timedelta(days=2)).isoformat(), "schema", "postgres-primary",
             "Added partial index on invoices(status, due_at)",
             "Online concurrent index build completed with zero downtime.",
             "dba-team", "mig-20261217", "CREATE INDEX CONCURRENTLY idx_invoices_open ...",
             "Low", None, json.dumps({})),
        ]
        conn.executemany(
            """
            INSERT INTO changes (
                id, timestamp, change_type, service, title, description,
                author, version, diff_summary, risk_level, linked_incident_id, metadata
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            changes_seed,
        )

        # Seed Replay Events for INC-1042
        replay_seed = [
            ("INC-1042", (now - timedelta(minutes=35)).isoformat(), 1, "Incident", "change", "Deploy v2.14.3", "Unbounded InvoiceCache rolled out to billing-worker-02", "Warning", "dependency_change_agent", 800, "{}"),
            ("INC-1042", (now - timedelta(minutes=24)).isoformat(), 2, "Incident", "anomaly", "Anomaly Detected: RSS Climb", "Memory anomaly crossed warning threshold (+184 MB/min)", "High", "supervisor", 1100, "{}"),
            ("INC-1042", (now - timedelta(minutes=23)).isoformat(), 3, "Agents", "assign", "Supervisor Assigned 6 Agents", "Adaptive routing selected Memory, Process/Log, API, Pipeline, Service Health, Change & Verifier agents", "Info", "supervisor", 650, "{}"),
            ("INC-1042", (now - timedelta(minutes=21)).isoformat(), 4, "Evidence", "collect", "EV-201 Captured", "RSS climbed from 58% to 92.4% on billing-worker-02", "Critical", "memory_agent", 900, json.dumps({"evidence_id": "EV-201"})),
            ("INC-1042", (now - timedelta(minutes=19)).isoformat(), 5, "Evidence", "collect", "EV-202 Change Diff Linked", "Release v2.14.3 commit 8f31c9a correlated 11m prior", "High", "dependency_change_agent", 780, json.dumps({"evidence_id": "EV-202"})),
            ("INC-1042", (now - timedelta(minutes=16)).isoformat(), 6, "Evidence", "collect", "EV-203 Log Cluster Ready", "142 GC overhead & allocation warnings grouped", "Critical", "process_log_agent", 1250, json.dumps({"evidence_id": "EV-203"})),
            ("INC-1042", (now - timedelta(minutes=14)).isoformat(), 7, "Agents", "finding", "OOMKill Events Verified", "4 container restarts with exit code 137 confirmed", "Critical", "service_health_agent", 620, json.dumps({"evidence_id": "EV-204"})),
            ("INC-1042", (now - timedelta(minutes=13)).isoformat(), 8, "Hypotheses", "propose", "Hypothesis H1 Proposed", "Memory Agent proposed unbounded cache leak regression", "High", "memory_agent", 700, json.dumps({"hypothesis_id": "HYP-01"})),
            ("INC-1042", (now - timedelta(minutes=12)).isoformat(), 9, "Hypotheses", "propose", "Hypothesis H2 Proposed", "Database Agent checked lock contention / pool exhaustion", "Medium", "database_agent", 820, json.dumps({"hypothesis_id": "HYP-02"})),
            ("INC-1042", (now - timedelta(minutes=10)).isoformat(), 10, "Evidence", "collect", "EV-207 DB Pool Healthy", "Primary DB pool at 62/100; zero lock waits", "Info", "database_agent", 540, json.dumps({"evidence_id": "EV-207"})),
            ("INC-1042", (now - timedelta(minutes=8)).isoformat(), 11, "Verification", "verify", "H2 Refuted & H1 Verified", "Verifier Agent eliminated DB contention and scored H1 at 91%", "Success", "verifier_agent", 1400, json.dumps({"confidence": 91})),
            ("INC-1042", (now - timedelta(minutes=5)).isoformat(), 12, "Diagnosis", "conclude", "Unified Root Cause Synthesized", "Supervisor published verified RCA & read-only remediation checklist", "Success", "supervisor", 950, json.dumps({"confidence": 91})),
        ]
        conn.executemany(
            """
            INSERT INTO replay_events (
                incident_id, timestamp, step_index, lane, event_type,
                title, description, severity, agent_id, duration_ms, metadata
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?)
            """,
            replay_seed,
        )

        # Seed Audit Trail events (Module 22)
        audit_seed = [
            ((now - timedelta(minutes=21)).isoformat(), "retry", "Warning", "pipeline_agent", "INC-1042", "kafka-admin-readonly",
             "Read-only lag query timed out after 5.0s; retried (1/2) with backoff.", 1, 0, None, 5020, "Recovered", "{}"),
            ((now - timedelta(minutes=18)).isoformat(), "fallback", "Warning", "disk_agent", "INC-1042", "volume-metrics-probe",
             "SMART IOPS detail unavailable in sandbox; switched to approved read-only fallback.", 2, 1, "Last known volume utilization & IO wait baseline", 620, "Fallback Active", "{}"),
            ((now - timedelta(minutes=15)).isoformat(), "missing_evidence", "Info", "verifier_agent", "INC-1042", "evidence-ledger",
             "Live JVM/runtime allocation flamegraph unavailable under read-only policy; confidence capped accordingly.", 0, 0, None, 110, "Documented", "{}"),
            ((now - timedelta(minutes=44)).isoformat(), "missing_evidence", "Warning", "api_agent", "INC-1041", "redis-inspector",
             "Redis keyspace eviction histogram partially truncated (last 10m missing).", 1, 1, "Synthetic endpoint latency baseline", 480, "Partial Data", "{}"),
            ((now - timedelta(hours=3)).isoformat(), "agent_timeout", "Error", "pipeline_agent", None, "dag-scheduler-probe",
             "Transient RPC timeout on batch scheduler endpoint; bounded retry succeeded on attempt 2.", 2, 0, None, 10240, "Recovered", "{}"),
            ((now - timedelta(hours=6)).isoformat(), "health_check", "Info", "supervisor", None, "agent-mesh",
             "Periodic health quorum completed: 11/11 specialist agents responsive (avg 130ms).", 0, 0, None, 210, "Healthy", "{}"),
        ]
        conn.executemany(
            """
            INSERT INTO audit_events (
                timestamp, event_type, severity, agent_id, incident_id, component,
                message, retries, fallback_used, fallback_detail, duration_ms, status, metadata
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            audit_seed,
        )

        # Seed Logs
        logs_seed = [
            ((now - timedelta(seconds=90)).isoformat(), "INFO", "supervisor", "nexora-core", "supervisor", "Telemetry ingestion nominal; 12 metrics validated per cycle", "{}"),
            ((now - timedelta(seconds=72)).isoformat(), "WARNING", "memory_agent", "billing-worker-02", "memory_agent", "RSS memory slope +184 MB/min exceeds threshold (+60 MB/min)", "{}"),
            ((now - timedelta(seconds=61)).isoformat(), "ERROR", "process_log_agent", "billing-worker-02", "process_log_agent", "OOMKilled event detected (exit code 137) — restart #4", "{}"),
            ((now - timedelta(seconds=48)).isoformat(), "WARNING", "api_agent", "api-gateway", "api_agent", "Endpoint /v2/invoices/reconcile p99=1420ms (504 rate 6.8%)", "{}"),
            ((now - timedelta(seconds=34)).isoformat(), "INFO", "database_agent", "postgres-primary", "database_agent", "Read-only check: pool 62/100, CPU 39.2%, 0 lock waits", "{}"),
            ((now - timedelta(seconds=21)).isoformat(), "SUCCESS", "verifier_agent", "nexora-verifier", "verifier_agent", "HYP-01 verified at 91% confidence; HYP-02 refuted by EV-207", "{}"),
            ((now - timedelta(seconds=9)).isoformat(), "INFO", "pipeline_agent", "invoice-pipeline", "pipeline_agent", "Kafka consumer lag currently 18,420 messages (monitoring recovery)", "{}"),
        ]
        conn.executemany(
            "INSERT INTO logs (timestamp, level, source, service, agent_id, message, metadata) VALUES (?,?,?,?,?,?,?)",
            logs_seed,
        )

        # Seed Agent Runs (Gantt / Trace view)
        runs_seed = [
            ("INC-1042", "supervisor", "Orchestrate INC-1042 Investigation", "Completed", (now - timedelta(minutes=24)).isoformat(), (now - timedelta(minutes=5)).isoformat(), 1840, 0, 0, "Synthesized verified RCA (91% confidence)", 91.0, "{}"),
            ("INC-1042", "memory_agent", "Profile RSS slope & heap pressure", "Completed", (now - timedelta(minutes=23)).isoformat(), (now - timedelta(minutes=20)).isoformat(), 640, 0, 0, "+184 MB/min sustained growth", 96.0, "{}"),
            ("INC-1042", "dependency_change_agent", "Correlate recent deployments & diffs", "Completed", (now - timedelta(minutes=22)).isoformat(), (now - timedelta(minutes=19)).isoformat(), 520, 0, 0, "Matched v2.14.3 InvoiceCache refactor", 94.0, "{}"),
            ("INC-1042", "process_log_agent", "Cluster OOM & GC warning logs", "Completed", (now - timedelta(minutes=20)).isoformat(), (now - timedelta(minutes=16)).isoformat(), 890, 0, 0, "142 GC overhead warnings clustered", 91.0, "{}"),
            ("INC-1042", "service_health_agent", "Audit container restart matrix", "Completed", (now - timedelta(minutes=18)).isoformat(), (now - timedelta(minutes=14)).isoformat(), 410, 0, 0, "4 OOMKilled restarts (exit 137)", 93.0, "{}"),
            ("INC-1042", "api_agent", "Trace /v2/invoices/reconcile latency", "Completed", (now - timedelta(minutes=15)).isoformat(), (now - timedelta(minutes=12)).isoformat(), 680, 0, 0, "p99 210ms → 1420ms; 6.8% 504s", 88.0, "{}"),
            ("INC-1042", "pipeline_agent", "Measure Kafka consumer lag", "Completed", (now - timedelta(minutes=14)).isoformat(), (now - timedelta(minutes=10)).isoformat(), 1120, 1, 0, "Lag reached 18,420 messages", 82.0, "{}"),
            ("INC-1042", "database_agent", "Verify primary DB pool & locks", "Completed", (now - timedelta(minutes=11)).isoformat(), (now - timedelta(minutes=9)).isoformat(), 470, 0, 0, "Pool nominal 62/100; 0 lock waits", 86.0, "{}"),
            ("INC-1042", "verifier_agent", "Score & verify hypothesis tournament", "Completed", (now - timedelta(minutes=8)).isoformat(), (now - timedelta(minutes=5)).isoformat(), 790, 0, 0, "H1 verified (91%); H2 refuted", 91.0, "{}"),
        ]
        conn.executemany(
            """
            INSERT INTO agent_runs (
                incident_id, agent_id, task, status, started_at, completed_at,
                duration_ms, retries, used_fallback, finding, confidence, metadata
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            runs_seed,
        )

        # Seed a default Ask NEXORA conversation
        conv_id = "conv-welcome"
        conn.execute(
            "INSERT INTO chat_conversations(id, title, created_at, updated_at) VALUES(?,?,?,?)",
            (conv_id, "INC-1042 Root Cause Briefing", (now - timedelta(minutes=10)).isoformat(), (now - timedelta(minutes=5)).isoformat()),
        )
        conn.execute(
            "INSERT INTO chat_messages(conversation_id, role, content, citations, meta, created_at) VALUES(?,?,?,?,?,?)",
            (
                conv_id,
                "assistant",
                "Welcome to **Ask NEXORA** (read-only, evidence-grounded intelligence).\n\n"
                "Currently tracking **2 active incidents**:\n"
                "• **INC-1042 (Critical)** — Billing worker memory leak cascading to API timeouts (Verified at **91%** confidence)\n"
                "• **INC-1041 (High)** — Analytics endpoint latency spike (Investigating, **74%** confidence)\n\n"
                "Ask me what caused an incident, which agent detected it, supporting evidence, or similar historical incidents.",
                json.dumps([
                    {"id": "EV-201", "title": "RSS Memory Climbed 58% → 92.4%", "source": "memory_agent"},
                    {"id": "EV-202", "title": "Release v2.14.3 Deployed 11m Before Onset", "source": "dependency_change_agent"},
                ]),
                json.dumps({"mode": "grounded-rules", "is_demo": True}),
                (now - timedelta(minutes=5)).isoformat(),
            ),
        )
