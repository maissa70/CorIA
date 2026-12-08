"""RAG léger : recherche BM25 dans des fichiers .md (aucune dépendance externe).

Format d'un fichier de coria/knowledge/ :
    source: Nom de la source (ex. Inserm, HAS, cours de cardiologie ISITCom)

    ## Titre de la section
    Texte de la section...

Chaque section "## ..." devient un passage cherchable.
Test à la main : python -m coria.triage.rag "mon coeur bat vite le soir"
"""
from __future__ import annotations

import math
import re
import sys
from collections import Counter
from pathlib import Path

from app.services.triage.rules import normalize

STOP = {
    "les", "des", "une", "est", "que", "qui", "pas", "pour", "dans", "avec", "sur",
    "mon", "ton", "son", "mes", "tes", "ses", "vous", "nous", "elle", "ils", "mais",
    "ces", "cet", "cette", "aux", "par", "plus", "comme", "tout", "tres", "fait",
    "suis", "ai", "ca", "ce", "il", "je", "tu", "on", "de", "du", "la", "le", "et",
    "en", "un", "ou", "se", "sa", "au", "si", "ne", "me", "te", "y", "a",
}


def tokens(text: str) -> list[str]:
    """Mots normalisés, tronqués à 5 lettres (palpitation / palpitations -> palpi)."""
    words = normalize(text).replace("'", " ").split()
    return [w[:5] for w in words if len(w) > 2 and w not in STOP]


class KnowledgeBase:
    def __init__(self, folder: str | Path | None = None) -> None:
        folder = Path(folder) if folder else Path(__file__).resolve().parents[3] / "knowledge"
        self.chunks: list[dict] = []
        for f in sorted(folder.glob("*.md")):
            self._load(f)
        self.N = len(self.chunks)
        self.avg_len = (sum(len(c["tokens"]) for c in self.chunks) / self.N) if self.N else 0
        self.df: Counter = Counter()
        for c in self.chunks:
            self.df.update(set(c["tokens"]))

    def _load(self, path: Path) -> None:
        raw = path.read_text(encoding="utf-8")
        source = path.stem
        m = re.match(r"\s*source:\s*(.+)", raw)
        if m:
            source = m.group(1).strip()
        for section in re.split(r"^## ", raw, flags=re.MULTILINE)[1:]:
            title, _, body = section.partition("\n")
            text = f"{title.strip()}. {body.strip()}"
            if body.strip():
                self.chunks.append(
                    {"source": source, "title": title.strip(), "text": text,
                     "tokens": tokens(text)}
                )

    def search(self, query: str, k: int = 3, min_score: float = 1.0) -> list[dict]:
        """Renvoie jusqu'à k passages avec un score BM25 >= min_score."""
        q = set(tokens(query))
        if not q or not self.N:
            return []
        k1, b = 1.5, 0.75
        scored = []
        for c in self.chunks:
            tf = Counter(c["tokens"])
            score = 0.0
            for w in q:
                if w not in tf:
                    continue
                idf = math.log(1 + (self.N - self.df[w] + 0.5) / (self.df[w] + 0.5))
                denom = tf[w] + k1 * (1 - b + b * len(c["tokens"]) / self.avg_len)
                score += idf * tf[w] * (k1 + 1) / denom
            if score >= min_score:
                scored.append({**c, "score": round(score, 2)})
        return sorted(scored, key=lambda x: x["score"], reverse=True)[:k]


if __name__ == "__main__":
    kb = KnowledgeBase()
    print(f"{kb.N} passages chargés")
    for p in kb.search(" ".join(sys.argv[1:]) or "palpitations le soir"):
        print(f"\n[{p['score']}] {p['source']} - {p['title']}\n{p['text']}")
