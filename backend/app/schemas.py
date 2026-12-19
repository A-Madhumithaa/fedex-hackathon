from __future__ import annotations

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SignalIngestPayload(BaseModel):
    source: str = Field(..., min_length=1, max_length=120)
    signal_type: str = Field("metric", description="metric | log | event | api | db | pipeline | change")
    severity: str = Field("Info", description="Critical | High | Medium | Low | Info | Warning | Error | Success")
    message: str = Field(..., min_length=1, max_length=1000)
    service: Optional[str] = "api-gateway"
    metrics: Optional[Dict[str, Any]] = None
    metadata: Optional[Dict[str, Any]] = None
    timestamp: Optional[str] = None


class ChatMessageRequest(BaseModel):
    conversation_id: Optional[str] = None
    message: str = Field(..., min_length=1, max_length=2000)
    incident_id: Optional[str] = None


class GenerateReportRequest(BaseModel):
    incident_id: str
    format: str = Field("html", description="html | json | pdf")
    title: Optional[str] = None


class SimulateIncidentRequest(BaseModel):
    scenario: str = Field("memory_leak_cascade", description="memory_leak_cascade | cpu_saturation | db_pool_exhaustion | network_packet_loss")
    speed: float = Field(1.0, ge=0.5, le=4.0)


class SettingsUpdateRequest(BaseModel):
    monitoring_interval_sec: Optional[int] = Field(None, ge=1, le=30)
    telemetry_mode: Optional[str] = None
    demo_mode: Optional[bool] = None
    environment: Optional[str] = None
    thresholds: Optional[Dict[str, float]] = None
    fault_tolerance: Optional[Dict[str, Any]] = None
    llm: Optional[Dict[str, Any]] = None
    ui: Optional[Dict[str, Any]] = None
