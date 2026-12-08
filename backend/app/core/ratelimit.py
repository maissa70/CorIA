"""Limitation de débit en mémoire (fenêtre glissante). Voir DECISIONS D8."""
from __future__ import annotations

import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

from app.core.config import get_settings

_lock = threading.Lock()
_hits: dict[str, deque] = defaultdict(deque)


def limiter(nom: str, max_requetes: int, fenetre_s: int):
    """Dépendance FastAPI : au plus `max_requetes` par `fenetre_s` secondes et par client."""

    def dependance(request: Request) -> None:
        if not get_settings().rate_limit_enabled:
            return
        client = request.client.host if request.client else "?"
        cle = f"{nom}:{client}:{request.cookies.get('coria_session', '')[-16:]}"
        t = time.monotonic()
        with _lock:
            q = _hits[cle]
            while q and q[0] <= t - fenetre_s:
                q.popleft()
            if len(q) >= max_requetes:
                raise HTTPException(429, "Trop de tentatives. Patientez une minute puis réessayez.")
            q.append(t)

    return dependance


def reinitialiser() -> None:
    with _lock:
        _hits.clear()
