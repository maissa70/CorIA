"""Environnement de test : base SQLite temporaire, LLM simulé, pas de limite de débit."""
from __future__ import annotations

import os
import tempfile
from pathlib import Path

_TMP = Path(tempfile.mkdtemp(prefix="coria_test_"))
os.environ.update({
    "CORIA_DATABASE_URL": "sqlite://",
    "CORIA_STORAGE_DIR": str(_TMP / "storage"),
    "CORIA_FAKE_LLM": "1",
    "CORIA_RATE_LIMIT_ENABLED": "0",
    "CORIA_LOAD_MODELS": "0",
    "CORIA_SECRET_KEY": "cle-de-test-0123456789abcdef0123456789abcdef",
    "GROQ_API_KEY": "",
})

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core.config import get_settings  # noqa: E402

get_settings.cache_clear()

from app.db.base import Base  # noqa: E402
from app.db.session import engine, init_db  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def base_propre():
    init_db()
    yield
    with engine().begin() as conn:  # vide les tables (plus rapide que drop/create)
        for t in reversed(Base.metadata.sorted_tables):
            conn.execute(t.delete())


class Patient:
    """Client HTTP d'un patient, qui recopie le jeton CSRF comme le front."""

    def __init__(self, email: str, consent_llm: bool = True, password: str = "motdepasse-solide") -> None:
        self.c = TestClient(app)
        self.email, self.password = email, password
        r = self.c.post("/api/auth/register", json={
            "email": email, "password": password, "display_name": email.split("@")[0],
            "consentement_donnees_sante": True, "consentement_llm": consent_llm})
        assert r.status_code == 200, r.text
        self.id = r.json()["id"]

    def _h(self) -> dict:
        return {"X-CSRF-Token": self.c.cookies.get("coria_csrf", "")}

    def get(self, url, **kw):
        return self.c.get(url, **kw)

    def post(self, url, **kw):
        return self.c.post(url, headers=self._h(), **kw)

    def put(self, url, **kw):
        return self.c.put(url, headers=self._h(), **kw)

    def delete(self, url, **kw):
        return self.c.request("DELETE", url, headers=self._h(), **kw)

    def relogin(self) -> None:
        self.c = TestClient(app)
        r = self.c.post("/api/auth/login", json={"email": self.email, "password": self.password})
        assert r.status_code == 200, r.text


@pytest.fixture
def alice():
    return Patient("alice@example.com")


@pytest.fixture
def bob():
    return Patient("bob@example.com")
