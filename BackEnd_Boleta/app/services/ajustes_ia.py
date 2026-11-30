"""Lectura de los ajustes de IA del usuario (tabla ajustes_ia)."""

from typing import Optional, Tuple

from app.services.cifrado import descifrar
from app.services.proveedores import PROVEEDORES, ConfigPropia


def leer_fila(supabase, user_id: str) -> Optional[dict]:
    try:
        resultado = (
            supabase.table("ajustes_ia")
            .select("modo,proveedor,modelo,base_url,api_key_cifrada,api_key_ultimos4")
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )
    except Exception as exc:  # noqa: BLE001
        # Sin tabla o sin conexión: se sigue con los modelos gratis.
        print(f"[ajustes_ia] no se pudieron leer los ajustes: {str(exc)[:160]}")
        return None
    filas = resultado.data or []
    return filas[0] if filas else None


def config_propia(supabase, user_id: str) -> Tuple[Optional[ConfigPropia], Optional[str]]:
    """(config, aviso). config es None si el usuario usa los modelos gratis o si su
    key guardada no se puede usar; en ese caso aviso explica por qué."""
    fila = leer_fila(supabase, user_id)
    if not fila or fila.get("modo") != "propio":
        return None, None
    proveedor = fila.get("proveedor")
    modelo = (fila.get("modelo") or "").strip()
    cifrada = fila.get("api_key_cifrada")
    if proveedor not in PROVEEDORES or not modelo or not cifrada:
        return None, "Tu configuración de IA está incompleta. Se usaron los modelos gratis."
    api_key = descifrar(cifrada)
    if not api_key:
        return None, (
            "No se pudo leer tu API key guardada; vuelve a ingresarla en Mi cuenta. "
            "Se usaron los modelos gratis."
        )
    return ConfigPropia(
        proveedor=proveedor,
        modelo=modelo,
        api_key=api_key,
        base_url=fila.get("base_url"),
    ), None
