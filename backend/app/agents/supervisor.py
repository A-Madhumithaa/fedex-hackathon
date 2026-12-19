from __future__ import annotations

from typing import Any, Dict, List

from .base import update_agent_state
from .specialists import SPECIALIST_REGISTRY
from ..services.incident_classifier import classify_incident
from ..services.hypothesis_engine import run_tournament
from ..services.verification_engine import verify_incident


class SupervisorAgent:
    """Module 6: Central Supervisor Agent coordinating all 11 specialist agents adaptively (Module 19)."""

    agent_id = "supervisor"

    def select_agents(self, title: str, description: str) -> Dict[str, Any]:
        return classify_incident(title, description)

    async def coordinate(self, incident_id: str, title: str, description: str, context: Dict[str, Any]) -> Dict[str, Any]:
        plan = self.select_agents(title, description)
        selected_ids: List[str] = plan["recommended_agents"]

        update_agent_state(
            self.agent_id,
            status="Investigating",
            progress=20,
            current_task=f"Adaptive routing {len(selected_ids)} specialist agents for {incident_id}",
            load_pct=84.0,
        )

        results: List[Dict[str, Any]] = []
        for idx, aid in enumerate(selected_ids):
            agent = SPECIALIST_REGISTRY.get(aid)
            if not agent:
                continue
            res = await agent.execute(incident_id, context)
            results.append(res)
            pct = int(20 + ((idx + 1) / max(1, len(selected_ids))) * 68)
            update_agent_state(self.agent_id, progress=pct)

        tournament = run_tournament(incident_id)
        verification = verify_incident(incident_id, context.get("missing_evidence", []))

        update_agent_state(
            self.agent_id,
            status="Active",
            progress=100,
            current_task=f"Monitoring telemetry streams & {incident_id} diagnosis",
            latest_finding=f"Completed {incident_id}: {verification['status']} ({verification['confidence_score']}% confidence)",
            load_pct=42.0,
            succeeded=True,
        )

        return {
            "incident_id": incident_id,
            "plan": plan,
            "agent_results": results,
            "tournament": tournament,
            "verification": verification,
        }


supervisor = SupervisorAgent()
