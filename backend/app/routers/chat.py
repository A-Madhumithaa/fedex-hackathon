from __future__ import annotations

import json
import uuid
from typing import Any, Dict, List

from fastapi import APIRouter

from ..database import get_conn, utc_now_iso
from ..schemas import ChatMessageRequest
from ..services.llm_provider import build_chat_context, get_llm_provider

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.get("/conversations")
def list_conversations() -> Dict[str, Any]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM chat_conversations ORDER BY updated_at DESC").fetchall()
    return {"conversations": [dict(r) for r in rows]}


@router.get("/conversations/{conv_id}")
def get_conversation(conv_id: str) -> Dict[str, Any]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM chat_messages WHERE conversation_id = ? ORDER BY id ASC", (conv_id,)
        ).fetchall()
    msgs = []
    for r in rows:
        d = dict(r)
        for k, default in (("citations", []), ("meta", {})):
            try:
                d[k] = json.loads(d[k])
            except Exception:
                d[k] = default
        msgs.append(d)
    return {"conversation_id": conv_id, "messages": msgs}


@router.post("/message")
def send_message(req: ChatMessageRequest) -> Dict[str, Any]:
    now = utc_now_iso()
    conv_id = req.conversation_id or f"conv-{uuid.uuid4().hex[:6]}"
    with get_conn() as conn:
        exists = conn.execute("SELECT id FROM chat_conversations WHERE id = ?", (conv_id,)).fetchone()
        if not exists:
            conn.execute(
                "INSERT INTO chat_conversations(id, title, created_at, updated_at) VALUES(?,?,?,?)",
                (conv_id, req.message[:48], now, now),
            )
        conn.execute(
            "INSERT INTO chat_messages(conversation_id, role, content, citations, meta, created_at) VALUES(?,?,?,?,?,?)",
            (conv_id, "user", req.message, "[]", "{}", now),
        )

    provider = get_llm_provider()
    ctx = build_chat_context(req.message, req.incident_id)
    ans = provider.answer(req.message, ctx)
    ans_time = utc_now_iso()

    with get_conn() as conn:
        conn.execute(
            "INSERT INTO chat_messages(conversation_id, role, content, citations, meta, created_at) VALUES(?,?,?,?,?,?)",
            (conv_id, "assistant", ans["content"], json.dumps(ans["citations"]), json.dumps(ans["meta"]), ans_time),
        )
        conn.execute("UPDATE chat_conversations SET updated_at = ? WHERE id = ?", (ans_time, conv_id))

    return {
        "conversation_id": conv_id,
        "reply": {
            "role": "assistant",
            "content": ans["content"],
            "citations": ans["citations"],
            "meta": ans["meta"],
            "created_at": ans_time,
        },
    }


@router.delete("/conversations/{conv_id}")
def delete_conversation(conv_id: str) -> Dict[str, Any]:
    with get_conn() as conn:
        conn.execute("DELETE FROM chat_messages WHERE conversation_id = ?", (conv_id,))
        conn.execute("DELETE FROM chat_conversations WHERE id = ?", (conv_id,))
    return {"deleted": True, "conversation_id": conv_id}
