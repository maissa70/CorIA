"""API unique de CorIA : assistant d'orientation, analyse ECG, dossier patient.

Lancer depuis backend/ :
    .venv\\Scripts\\python.exe -m uvicorn app.main:app --reload --port 8000
Documentation interactive : http://localhost:8000/docs
"""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.logs import configurer_logs
from ml import wrapper

log = logging.getLogger("coria")


@asynccontextmanager
async def lifespan(app: FastAPI):
    configurer_logs()
    s = get_settings()
    try:
        from app.db.session import init_db
        from app.services.inference import marquer_explications_interrompues
        init_db()
        marquer_explications_interrompues()
    except ImportError:
        pass
    if s.load_models:
        try:
            log.info("modèles chargés : %s", wrapper.charger_tous())
        except Exception as e:  # l'API démarre quand même ; l'import ECG renverra une erreur claire
            log.error("chargement des modèles impossible : %s", type(e).__name__)
    yield


app = FastAPI(title="CorIA", version="2.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type", "X-CSRF-Token"],
)


@app.middleware("http")
async def entetes_securite(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault("Permissions-Policy", "camera=(), geolocation=()")
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    return response


@app.get("/api/health")
def health() -> dict:
    return {"ok": True, "modeles": wrapper.modeles_disponibles()}


def _inclure_routers() -> None:
    import importlib

    for nom in ("auth", "patients", "chat", "ecg", "history", "reports"):
        try:
            mod = importlib.import_module(f"app.routers.{nom}")
        except ModuleNotFoundError as e:
            if e.name == f"app.routers.{nom}":
                continue
            raise
        app.include_router(mod.router, prefix="/api")


_inclure_routers()
