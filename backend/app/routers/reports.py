from __future__ import annotations

import json
from typing import Any, Dict

from fastapi import APIRouter, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse

from ..schemas import GenerateReportRequest
from ..services.reporting_service import generate_report, get_report, list_reports

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("")
def get_all_reports() -> Dict[str, Any]:
    return {"reports": list_reports()}


@router.post("/generate")
def create_report(req: GenerateReportRequest) -> Dict[str, Any]:
    try:
        return generate_report(req.incident_id, req.format, req.title)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.get("/{report_id}")
def preview_report(report_id: str) -> Dict[str, Any]:
    rep = get_report(report_id)
    if not rep:
        raise HTTPException(status_code=404, detail="Report not found")
    return rep


@router.get("/{report_id}/download/{fmt}")
def download_report(report_id: str, fmt: str):
    rep = get_report(report_id)
    if not rep:
        raise HTTPException(status_code=404, detail="Report not found")
    if fmt == "json":
        return JSONResponse(
            content=rep["content_json"],
            headers={"Content-Disposition": f'attachment; filename="{report_id}.json"'},
        )
    return HTMLResponse(
        content=rep["content_html"],
        headers={"Content-Disposition": f'attachment; filename="{report_id}.html"'},
    )
