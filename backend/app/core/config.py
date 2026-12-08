"""Configuration unique de CorIA, lue depuis l'environnement ou le fichier .env."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
REPO_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="CORIA_", env_file=(REPO_DIR / ".env", BACKEND_DIR / ".env"),
        env_file_encoding="utf-8", extra="ignore",
    )

    # Secrets et services externes (jamais côté front)
    groq_api_key: str = Field("", validation_alias=AliasChoices("GROQ_API_KEY", "CORIA_GROQ_API_KEY"))
    groq_model: str = Field("openai/gpt-oss-120b", validation_alias=AliasChoices("GROQ_MODEL", "CORIA_GROQ_MODEL"))
    fake_llm: bool = False  # CORIA_FAKE_LLM=1 : client Groq simulé (tests E2E, démo hors ligne)

    # Sécurité
    secret_key: str = "dev-secret-a-changer-en-production-0123456789abcdef"
    jwt_ttl_minutes: int = 60 * 12
    cookie_secure: bool = False  # True en production (HTTPS)
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    rate_limit_enabled: bool = True

    # Base de données
    database_url: str = f"sqlite:///{(BACKEND_DIR / 'coria.db').as_posix()}"

    # ML : le code et les artefacts restent dans CorIA-prédiction (jamais modifiés)
    ml_root: Path = REPO_DIR / "CorIA-prédiction"
    load_models: bool = True  # False : pas de chargement des poids (tests rapides)
    storage_dir: Path = BACKEND_DIR / "storage"
    max_upload_mb: int = 20
    explain_sync: bool = False  # True : explications calculées dans la requête (tests)

    @property
    def artefacts(self) -> dict[str, Path]:
        return {
            "ResNet1D": self.ml_root / "artefacts" / "resnet1d_v1_crop_cosine_nopw_ens",
            "Transformer": self.ml_root / "artefacts" / "transformer",
        }


@lru_cache
def get_settings() -> Settings:
    """GROQ_API_KEY et GROQ_MODEL sans préfixe ; les autres réglages avec le préfixe CORIA_."""
    return Settings()
