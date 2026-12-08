"""Modèle de données de CorIA (SQLAlchemy 2). Toutes les tables patient portent user_id."""
from __future__ import annotations

from datetime import datetime

from sqlalchemy import (JSON, Boolean, CheckConstraint, DateTime, Float, ForeignKey, Integer,
                        String, Text)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, now

FK_USER = "users.id"


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), default="patient")  # patient | medecin (prévu)
    display_name: Mapped[str] = mapped_column(String(80), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    profile: Mapped["PatientProfile"] = relationship(back_populates="user", cascade="all, delete-orphan",
                                                     uselist=False)


class PatientProfile(Base):
    __tablename__ = "patient_profiles"
    user_id: Mapped[int] = mapped_column(ForeignKey(FK_USER, ondelete="CASCADE"), primary_key=True)
    age: Mapped[int | None] = mapped_column(Integer)
    sexe: Mapped[str | None] = mapped_column(String(10))  # F | M | autre ; utile pour le seuil QTc
    antecedents: Mapped[str] = mapped_column(Text, default="")
    traitements: Mapped[str] = mapped_column(Text, default="")
    allergies: Mapped[str] = mapped_column(Text, default="")
    contact_urgence_nom: Mapped[str] = mapped_column(String(120), default="")
    contact_urgence_tel: Mapped[str] = mapped_column(String(40), default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)
    user: Mapped[User] = relationship(back_populates="profile")


class Consent(Base):
    __tablename__ = "consents"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey(FK_USER, ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(40))  # donnees_sante | llm_externe | chat_contexte_ecg
    granted: Mapped[bool] = mapped_column(Boolean)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class ChatSession(Base):
    __tablename__ = "chat_sessions"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey(FK_USER, ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(120), default="Nouvelle consultation")
    urgence: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)
    messages: Mapped[list["ChatMessage"]] = relationship(
        back_populates="session", cascade="all, delete-orphan", order_by="ChatMessage.id")


class ChatMessage(Base):
    __tablename__ = "chat_messages"
    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("chat_sessions.id", ondelete="CASCADE"), index=True)
    role: Mapped[str] = mapped_column(String(20))  # user | assistant | system_event
    content: Mapped[str] = mapped_column(Text)
    sources: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    session: Mapped[ChatSession] = relationship(back_populates="messages")


class TriageOutcome(Base):
    __tablename__ = "triage_outcomes"
    __table_args__ = (CheckConstraint("issue in ('benin','ecg_conseille','urgence')"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey(FK_USER, ondelete="CASCADE"), index=True)
    session_id: Mapped[int | None] = mapped_column(ForeignKey("chat_sessions.id", ondelete="SET NULL"))
    issue: Mapped[str] = mapped_column(String(20))
    resume: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class EcgRequest(Base):
    __tablename__ = "ecg_requests"
    __table_args__ = (CheckConstraint("statut in ('en_attente','recu','annule')"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey(FK_USER, ondelete="CASCADE"), index=True)
    session_id: Mapped[int | None] = mapped_column(ForeignKey("chat_sessions.id", ondelete="SET NULL"))
    outcome_id: Mapped[int | None] = mapped_column(ForeignKey("triage_outcomes.id", ondelete="SET NULL"))
    motif: Mapped[str] = mapped_column(Text, default="")
    statut: Mapped[str] = mapped_column(String(20), default="en_attente")
    ecg_record_id: Mapped[int | None] = mapped_column(ForeignKey("ecg_records.id", ondelete="SET NULL"))
    annulation_notifiee: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now, onupdate=now)


class EcgRecord(Base):
    __tablename__ = "ecg_records"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey(FK_USER, ondelete="CASCADE"), index=True)
    stored_name: Mapped[str] = mapped_column(String(64))  # nom aléatoire, sans extension
    format: Mapped[str] = mapped_column(String(10))  # csv | npy | wfdb
    sha256: Mapped[str] = mapped_column(String(64))
    fs: Mapped[float | None] = mapped_column(Float)
    unite: Mapped[str] = mapped_column(String(10), default="mV")
    qc: Mapped[dict] = mapped_column(JSON, default=dict)
    qc_statut: Mapped[str] = mapped_column(String(20), default="inconnu")
    request_id: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Prediction(Base):
    __tablename__ = "predictions"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey(FK_USER, ondelete="CASCADE"), index=True)
    ecg_record_id: Mapped[int] = mapped_column(ForeignKey("ecg_records.id", ondelete="CASCADE"), index=True)
    modele: Mapped[str] = mapped_column(String(40))
    modele_version: Mapped[str] = mapped_column(String(120), default="")
    probabilites: Mapped[dict] = mapped_column(JSON, default=dict)
    seuils: Mapped[dict] = mapped_column(JSON, default=dict)
    positifs: Mapped[list] = mapped_column(JSON, default=list)
    brut: Mapped[dict] = mapped_column(JSON, default=dict)  # sortie complète de predict()
    mesures: Mapped[dict] = mapped_column(JSON, default=dict)
    resume: Mapped[dict] = mapped_column(JSON, default=dict)
    explication: Mapped[dict | None] = mapped_column(JSON)
    explication_statut: Mapped[str] = mapped_column(String(10), default="pending")  # pending|done|error
    rapport_llm: Mapped[dict | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class SymptomEntry(Base):
    __tablename__ = "symptom_entries"
    __table_args__ = (CheckConstraint("intensite between 1 and 10"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey(FK_USER, ondelete="CASCADE"), index=True)
    type: Mapped[str] = mapped_column(String(40))
    intensite: Mapped[int] = mapped_column(Integer)
    contexte: Mapped[list] = mapped_column(JSON, default=list)  # effort, repos, stress, cafe
    note: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class AuditLog(Base):
    __tablename__ = "audit_log"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(Integer, index=True)  # pas de FK : survit à la suppression
    action: Mapped[str] = mapped_column(String(60))
    target: Mapped[str] = mapped_column(String(120), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class ShareLink(Base):
    """Prévu pour l'espace médecin (partage par lien temporaire révocable). Non exposé par l'API."""
    __tablename__ = "share_links"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey(FK_USER, ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
