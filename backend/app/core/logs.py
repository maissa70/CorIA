"""Journalisation sans données de santé : seuls des identifiants techniques et des types d'erreur."""
from __future__ import annotations

import logging


def configurer_logs() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    # Le journal d'accès d'uvicorn contient les URL : elles ne portent que des identifiants.
    logging.getLogger("multipart").setLevel(logging.WARNING)
