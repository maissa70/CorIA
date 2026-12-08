from __future__ import annotations

from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings

_engine = None
SessionLocal = sessionmaker(autoflush=False, expire_on_commit=False)


def engine():
    global _engine
    if _engine is None:
        url = get_settings().database_url
        args = {"check_same_thread": False} if url.startswith("sqlite") else {}
        extra = {}
        if url in ("sqlite://", "sqlite:///:memory:"):  # tests : une seule connexion partagée
            from sqlalchemy.pool import StaticPool
            extra = {"poolclass": StaticPool}
        _engine = create_engine(url, connect_args=args, pool_pre_ping=True, **extra)
        if url.startswith("sqlite"):
            @event.listens_for(_engine, "connect")
            def _fk(conn, _):
                conn.execute("PRAGMA foreign_keys=ON")
        SessionLocal.configure(bind=_engine)
    return _engine


def reset_engine() -> None:
    """Pour les tests : oublie le moteur courant."""
    global _engine
    if _engine is not None:
        _engine.dispose()
    _engine = None


def init_db() -> None:
    """Crée le schéma s'il manque (développement). En production : `alembic upgrade head`."""
    from app.db import models  # noqa: F401
    from app.db.base import Base

    Base.metadata.create_all(engine())


def get_db() -> Iterator[Session]:
    engine()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
