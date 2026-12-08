"""API HTTP de CorIA : relie le front React au chat (Groq + RAG).

Lancer depuis la racine du projet :
    uvicorn coria.api:app --reload --port 8000
Documentation interactive : http://localhost:8000/docs
"""
from __future__ import annotations

import uuid

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from coria.triage.chat import MedicalChat

app = FastAPI(title="CorIA")

# Origines autorisées : le serveur de développement Vite. Ajoute ton domaine en production.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

SESSIONS: dict[str, MedicalChat] = {}  # en mémoire uniquement : rien n'est écrit sur disque
MAX_SESSIONS = 200


class MessageIn(BaseModel):
    message: str = Field(min_length=1, max_length=1000)


@app.post("/v1/sessions")
def create_session() -> dict:
    if len(SESSIONS) >= MAX_SESSIONS:  # évite de saturer la mémoire
        SESSIONS.pop(next(iter(SESSIONS)))
    session_id = uuid.uuid4().hex
    SESSIONS[session_id] = MedicalChat()
    return {"session_id": session_id}


@app.post("/v1/sessions/{session_id}/messages")
def send_message(session_id: str, body: MessageIn) -> dict:
    chat = SESSIONS.get(session_id)
    if chat is None:
        raise HTTPException(status_code=404, detail="Session inconnue ou expirée")
    return chat.handle(body.message.strip())


@app.delete("/v1/sessions/{session_id}")
def delete_session(session_id: str) -> dict:
    SESSIONS.pop(session_id, None)
    return {"ok": True}