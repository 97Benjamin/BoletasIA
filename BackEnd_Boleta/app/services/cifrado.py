"""Cifrado de las API keys de los usuarios (Fernet con IA_KEYS_SECRET).

IA_KEYS_SECRET vive solo en el servidor (variables de entorno de Render). Si se pierde
o se cambia, las keys guardadas ya no se pueden descifrar y los usuarios vuelven a los
modelos gratis hasta que ingresen su key de nuevo.
"""

import os
from pathlib import Path
from typing import Optional

from cryptography.fernet import Fernet, InvalidToken
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

_FERNET: Optional[Fernet] = None


def _fernet() -> Optional[Fernet]:
    global _FERNET
    if _FERNET is None:
        secreto = (os.getenv("IA_KEYS_SECRET") or "").strip()
        if not secreto:
            return None
        try:
            _FERNET = Fernet(secreto.encode())
        except (ValueError, TypeError):
            print("[cifrado] IA_KEYS_SECRET no es una clave Fernet válida.")
            return None
    return _FERNET


def cifrado_disponible() -> bool:
    return _fernet() is not None


def cifrar(texto: str) -> str:
    fernet = _fernet()
    if fernet is None:
        raise RuntimeError("El servidor no tiene configurado el cifrado (IA_KEYS_SECRET).")
    return fernet.encrypt(texto.encode()).decode()


def descifrar(token: str) -> Optional[str]:
    """Devuelve None si no hay secreto o el token no corresponde a este secreto."""
    fernet = _fernet()
    if fernet is None:
        return None
    try:
        return fernet.decrypt(token.encode()).decode()
    except (InvalidToken, ValueError, TypeError):
        return None
