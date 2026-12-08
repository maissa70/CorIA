"""Validation stricte des fichiers ECG (règle 6) : la seule barrière qui compte est ici.

Acceptés : CSV (texte), NPY (signature \\x93NUMPY), WFDB (paire .hea texte lisible + .dat).
Refusés : tout le reste, y compris un fichier renommé (contenu vérifié, pas seulement l'extension).
Le nom d'origine est ignoré : le fichier est stocké sous un nom aléatoire.
"""
from __future__ import annotations

import hashlib
import re
import secrets
from dataclasses import dataclass
from pathlib import Path

MESSAGE_REFUS = ("Ce fichier n'est pas un ECG numérique. Formats acceptés : CSV, WFDB (.hea + .dat) "
                 "ou NPY. Demandez le fichier numérique au centre où vous avez fait l'examen.")
EXTENSIONS = {".csv", ".npy", ".hea", ".dat"}
# Signatures binaires connues (images, vidéos, documents, archives, exécutables...)
SIGNATURES = [
    b"\x89PNG", b"\xff\xd8\xff", b"GIF8", b"BM", b"RIFF", b"%PDF", b"PK\x03\x04", b"PK\x05\x06",
    b"Rar!", b"7z\xbc\xaf", b"\x1f\x8b", b"BZh", b"\xd0\xcf\x11\xe0", b"MZ", b"\x7fELF",
    b"II*\x00", b"MM\x00*", b"\x1aE\xdf\xa3", b"OggS", b"ID3", b"fLaC", b"{\\rtf", b"<?xml",
    b"<!DOCTYPE", b"<html", b"<svg",
]
_FTYP = re.compile(rb"^....ftyp")  # MP4, MOV, HEIC, AVIF...
_HEA_LIGNE1 = re.compile(r"^\s*[\w\-./]+(/\d+)?\s+(\d+)\s+(\d+(\.\d+)?)(/\d+(\.\d+)?)?(\(\d+\))?\s+(\d+)")


class FichierRefuse(ValueError):
    def __init__(self, detail: str = "") -> None:
        super().__init__(MESSAGE_REFUS)
        self.detail = detail


@dataclass
class FichierValide:
    format: str  # csv | npy | wfdb
    contenus: dict[str, bytes]  # extension -> octets
    sha256: str


def _signature_interdite(data: bytes, binaire: bool = False) -> bool:
    """binaire=True (.dat) : seules les signatures longues comptent, pour éviter qu'un
    échantillon brut qui commencerait par « BM » ou « MZ » soit refusé à tort."""
    debut = data[:16]
    sigs = [s for s in SIGNATURES if len(s) >= 4] if binaire else SIGNATURES
    return any(debut.startswith(s) for s in sigs) or bool(_FTYP.match(data[:12]))


def _texte(data: bytes) -> str:
    if b"\x00" in data[:4096]:
        raise FichierRefuse("octets nuls dans un fichier texte")
    for enc in ("utf-8-sig", "latin-1"):
        try:
            texte = data.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    imprimables = sum(c.isprintable() or c in "\r\n\t" for c in texte[:4096])
    if not texte.strip() or imprimables < 0.98 * len(texte[:4096]):
        raise FichierRefuse("texte non décodable")
    return texte


def _valider_csv(data: bytes) -> None:
    lignes = [l for l in _texte(data).splitlines() if l.strip()][:20]
    if len(lignes) < 2:
        raise FichierRefuse("CSV trop court")
    sep = max((",", ";", "\t"), key=lambda s: lignes[-1].count(s))
    nb = [len(l.split(sep)) for l in lignes[1:]]
    if min(nb) < 2:
        raise FichierRefuse("CSV sans colonnes")
    nombre = re.compile(r"^\s*[-+]?(\d+([.,]\d*)?|[.,]\d+)([eE][-+]?\d+)?\s*$")
    for l in lignes[1:]:
        cellules = l.split(sep)
        if sum(bool(nombre.match(c)) for c in cellules) < 0.9 * len(cellules):
            raise FichierRefuse("CSV non numérique")


def _valider_npy(data: bytes) -> None:
    if not data.startswith(b"\x93NUMPY"):
        raise FichierRefuse("signature NPY absente")
    import io

    import numpy as np
    try:
        arr = np.load(io.BytesIO(data), allow_pickle=False)
    except Exception as e:
        raise FichierRefuse("NPY illisible") from e
    if arr.ndim != 2 or arr.dtype.kind not in "fiu" or 12 not in arr.shape:
        raise FichierRefuse("NPY : tableau 2D numérique à 12 dérivations attendu")


def _valider_hea(data: bytes) -> None:
    lignes = [l for l in _texte(data).splitlines() if l.strip() and not l.startswith("#")]
    if not lignes or not _HEA_LIGNE1.match(lignes[0]):
        raise FichierRefuse("en-tête WFDB illisible")
    n_sig = int(_HEA_LIGNE1.match(lignes[0]).group(2))
    if not 1 <= n_sig <= 16 or len(lignes) < 1 + n_sig:
        raise FichierRefuse("en-tête WFDB incomplet")


def valider(fichiers: list[tuple[str, bytes]], max_octets: int) -> FichierValide:
    """fichiers : [(nom d'origine, octets)] ; un seul fichier, ou la paire .hea + .dat."""
    if not fichiers or len(fichiers) > 2:
        raise FichierRefuse("nombre de fichiers")
    par_ext: dict[str, bytes] = {}
    for nom, data in fichiers:
        ext = Path(nom or "").suffix.lower()
        if ext not in EXTENSIONS:
            raise FichierRefuse(f"extension {ext or 'absente'}")
        if not data:
            raise FichierRefuse("fichier vide")
        if len(data) > max_octets:
            raise FichierRefuse("trop volumineux")
        if _signature_interdite(data, binaire=ext == ".dat"):
            raise FichierRefuse("signature binaire interdite")
        if ext in par_ext:
            raise FichierRefuse("doublon")
        par_ext[ext] = data
    exts = set(par_ext)
    if exts == {".csv"}:
        _valider_csv(par_ext[".csv"])
        fmt = "csv"
    elif exts == {".npy"}:
        _valider_npy(par_ext[".npy"])
        fmt = "npy"
    elif exts == {".hea", ".dat"}:
        _valider_hea(par_ext[".hea"])
        fmt = "wfdb"
    else:
        raise FichierRefuse("combinaison de fichiers")
    h = hashlib.sha256()
    for ext in sorted(par_ext):
        h.update(par_ext[ext])
    return FichierValide(fmt, par_ext, h.hexdigest())


LEADS = ["I", "II", "III", "AVR", "AVL", "AVF", "V1", "V2", "V3", "V4", "V5", "V6"]


def normaliser_csv(data: bytes) -> bytes:
    """Met le CSV au format lu par load_ecg() : séparateur virgule, point décimal, en-tête.
    Le contenu numérique n'est pas modifié."""
    lignes = [l for l in _texte(data).splitlines() if l.strip()]
    sep = max((",", ";", "\t"), key=lambda c: lignes[-1].count(c))
    if sep != ",":
        lignes = [",".join(c.strip().replace(",", ".") for c in l.split(sep)) for l in lignes]
    premiere = lignes[0].split(",")
    nombre = re.compile(r"^\s*[-+]?(\d+(\.\d*)?|\.\d+)([eE][-+]?\d+)?\s*$")
    if all(nombre.match(c) for c in premiere) and len(premiere) == 12:
        lignes.insert(0, ",".join(LEADS))  # pas d'en-tête : ordre standard des 12 dérivations
    return ("\n".join(lignes) + "\n").encode("utf-8")


def stocker(v: FichierValide, dossier: Path) -> tuple[str, Path]:
    """Écrit hors du dossier web sous un nom aléatoire. Renvoie (nom, chemin à lire)."""
    dossier.mkdir(parents=True, exist_ok=True)
    nom = secrets.token_hex(16)
    if v.format == "csv":
        v.contenus[".csv"] = normaliser_csv(v.contenus[".csv"])
    for ext, data in v.contenus.items():
        (dossier / f"{nom}{ext}").write_bytes(data)
    if v.format == "wfdb":
        hea = dossier / f"{nom}.hea"
        # le nom d'enregistrement de l'en-tête doit correspondre au nom aléatoire
        lignes = hea.read_text(encoding="latin-1").splitlines()
        i = next(k for k, l in enumerate(lignes) if l.strip() and not l.startswith("#"))
        champs = lignes[i].split()
        champs[0] = nom
        lignes[i] = " ".join(champs)
        for k in range(i + 1, len(lignes)):
            if lignes[k].strip() and not lignes[k].startswith("#"):
                c = lignes[k].split()
                c[0] = f"{nom}.dat"
                lignes[k] = " ".join(c)
        hea.write_text("\n".join(lignes) + "\n", encoding="latin-1")
        return nom, dossier / f"{nom}.hea"
    return nom, dossier / f"{nom}.{v.format}"
