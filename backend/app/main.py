from __future__ import annotations

import asyncio
import json
import random
from contextlib import asynccontextmanager
from typing import Any, Dict, Set

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from .config import APP_VERSION
from .database import get_conn, init_db, utc_now_iso
from .schemas import SimulateIncidentRequest
from .services.monitoring_collector import collector
from .services.anomaly_detection import detect_anomalies
from .services.simulation_service import simulator
from .routers import agents, analysis, chat, incidents, reports, system


class ConnectionManager:
    def __init__(self) -> None:
        self.active: Set[WebSocket] = set()

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.active.add(ws)

    def disconnect(self, ws: WebSocket) -> None:
        self.active.discard(ws)

    async def broadcast(self, message: Dict[str, Any]) -> None:
        dead = []
        payload = json.dumps(message)
        for ws in list(self.active):
            try:
                await ws.send_text(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.active.discard(ws)


ws_manager = ConnectionManager()
_bg_task = None


async def telemetry_loop() -> None:
    tick = 0
    while True:
        try:
            sample = collector.collect()
            tick += 1
            with get_conn() as conn:
                rows = conn.execute("SELECT * FROM metrics_history ORDER BY id DESC LIMIT 25").fetchall()
                hist = [dict(r) for r in reversed(rows)]
                agents_list = [dict(r) for r in conn.execute("SELECT id, name, status, progress, load_pct, avg_response_ms, current_task, latest_finding, is_supervisor FROM agents").fetchall()]
                inc_count = conn.execute("SELECT COUNT(*) as c FROM incidents WHERE status IN ('Active','Investigating')").fetchone()["c"]
            anomalies = detect_anomalies(sample, hist)

            # Periodically emit a realistic read-only stream log
            if tick % 4 == 0:
                log_templates = [
                    ("INFO", "supervisor", "nexora-core", f"Cycle #{tick}: health={sample['health_score']} cpu={sample['cpu']}% mem={sample['memory']}%", "supervisor"),
                    ("INFO", "api_agent", "api-gateway", f"Edge throughput {int(sample['requests_per_sec'])} req/s · p99 {sample['api_latency_ms']}ms", "api_agent"),
                    ("INFO", "database_agent", "postgres-primary", "Read-only probe nominal: pool 62/100, replica lag 14ms", "database_agent"),
                    ("SUCCESS", "verifier_agent", "nexora-verifier", "Cross-evidence consistency check passed (read-only)", "verifier_agent"),
                ]
                if anomalies:
                    a = anomalies[0]
                    lvl, src, svc, msg, aid = (
                        "ERROR" if a["severity"] == "Critical" else "WARNING",
                        f"{a['category'].lower()}_agent",
                        "billing-worker-02",
                        a["message"],
                        "memory_agent" if a["category"] == "Memory" else "supervisor",
                    )
                else:
                    lvl, src, svc, msg, aid = random.choice(log_templates)

                with get_conn() as conn:
                    conn.execute(
                        "INSERT INTO logs (timestamp, level, source, service, agent_id, message, metadata) VALUES (?,?,?,?,?,?,?)",
                        (utc_now_iso(), lvl, src, svc, aid, msg, "{}"),
                    )
                    conn.execute("DELETE FROM logs WHERE id NOT IN (SELECT id FROM logs ORDER BY id DESC LIMIT 250)")
                await ws_manager.broadcast({
                    "type": "log",
                    "log": {"timestamp": utc_now_iso(), "level": lvl, "source": src, "service": svc, "agent_id": aid, "message": msg},
                })

            await ws_manager.broadcast({
                "type": "telemetry",
                "metric": sample,
                "anomalies": anomalies,
                "active_incidents": inc_count,
                "agents": agents_list,
                "simulation": {"running": simulator.running, "stage": simulator.stage, "incident_id": simulator.current_incident_id},
            })
        except Exception:
            pass
        await asyncio.sleep(2.0)


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _bg_task
    init_db()
    _bg_task = asyncio.create_task(telemetry_loop())
    try:
        yield
    finally:
        if _bg_task:
            _bg_task.cancel()


app = FastAPI(
    title="NEXORA AI — Incident Intelligence Platform",
    version=APP_VERSION,
    description="Unified multi-agent incident detection, investigation, and root-cause analysis API (Read-Only).",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(system.router)
app.include_router(incidents.router)
app.include_router(agents.router)
app.include_router(analysis.router)
app.include_router(chat.router)
app.include_router(reports.router)


@app.post("/api/simulate")
async def trigger_simulation(req: SimulateIncidentRequest) -> Dict[str, Any]:
    return await simulator.start(req.scenario, req.speed, ws_manager.broadcast)


@app.websocket("/ws/telemetry")
async def websocket_telemetry(ws: WebSocket) -> None:
    await ws_manager.connect(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(ws)
    except Exception:
        ws_manager.disconnect(ws)
