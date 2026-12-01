"""Llamadas al proveedor de IA propio del usuario (su API key).

Proveedores: gemini, openai, anthropic, openrouter, groq y "compatible" (cualquier
API compatible con OpenAI, con su URL base). Cada función lanza ErrorProveedor con un
mensaje corto y entendible (sin la key) para mostrarle al usuario.
"""

import base64
import ipaddress
import socket
from dataclasses import dataclass
from typing import Optional
from urllib.parse import urlparse

import httpx
from openai import OpenAI

PROVEEDORES = ("gemini", "openai", "anthropic", "openrouter", "groq", "compatible")

NOMBRES = {
    "gemini": "Google Gemini",
    "openai": "OpenAI",
    "anthropic": "Anthropic",
    "openrouter": "OpenRouter",
    "groq": "Groq",
    "compatible": "Proveedor compatible con OpenAI",
}

_BASE_URLS = {
    "openai": "https://api.openai.com/v1",
    "openrouter": "https://openrouter.ai/api/v1",
    "groq": "https://api.groq.com/openai/v1",
}

_ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"
_ANTHROPIC_VERSION = "2023-06-01"
_TIMEOUT = 90.0


@dataclass
class ConfigPropia:
    proveedor: str
    modelo: str
    api_key: str
    base_url: Optional[str] = None


class ErrorProveedor(Exception):
    """Error del proveedor propio, con mensaje apto para el usuario."""


def validar_base_url(url: str) -> str:
    """URL base de un proveedor "compatible": https y no apuntar a redes internas
    (evita que el servidor se use para llegar a servicios privados)."""
    limpia = url.strip().rstrip("/")
    partes = urlparse(limpia)
    if partes.scheme != "https" or not partes.hostname:
        raise ValueError("La URL base debe empezar con https://")
    try:
        direcciones = {info[4][0] for info in socket.getaddrinfo(partes.hostname, None)}
    except socket.gaierror as exc:
        raise ValueError("No se encontró el servidor de esa URL base.") from exc
    for direccion in direcciones:
        ip = ipaddress.ip_address(direccion.split("%")[0])
        if not ip.is_global:
            raise ValueError("La URL base no puede apuntar a una red interna.")
    return limpia


def _mensaje_error(exc: Exception, cfg: ConfigPropia) -> str:
    status = getattr(exc, "status_code", None)
    if status is None and isinstance(exc, httpx.HTTPStatusError):
        status = exc.response.status_code
    if status in (401, 403):
        return "la API key es inválida o no tiene permiso"
    if status == 402:
        return "la cuenta del proveedor no tiene saldo"
    if status == 404:
        disponibles = listar_modelos(cfg)
        sugerencia = (
            ". Modelos disponibles con tu key: " + ", ".join(disponibles) if disponibles else ""
        )
        return f'el modelo "{cfg.modelo}" no existe o tu key no tiene acceso{sugerencia}'
    if status == 429:
        return "se alcanzó el límite de uso o no queda saldo"
    if status is not None and status >= 500:
        return "el proveedor no está disponible en este momento"
    if isinstance(exc, (httpx.TimeoutException, TimeoutError)) or "timeout" in type(exc).__name__.lower():
        return "el proveedor tardó demasiado en responder"
    texto = str(exc).replace(cfg.api_key, "***")[:160]
    return texto or type(exc).__name__


def _cliente_openai(cfg: ConfigPropia) -> OpenAI:
    base_url = cfg.base_url if cfg.proveedor == "compatible" else _BASE_URLS[cfg.proveedor]
    return OpenAI(base_url=base_url, api_key=cfg.api_key, timeout=_TIMEOUT, max_retries=0)


def _crear_openai(cliente: OpenAI, **kwargs):
    # Algunos modelos (ej. razonamiento de OpenAI) solo aceptan la temperatura por defecto.
    try:
        return cliente.chat.completions.create(**kwargs)
    except Exception as exc:  # noqa: BLE001
        if getattr(exc, "status_code", None) == 400 and "temperature" in str(exc).lower():
            kwargs.pop("temperature", None)
            return cliente.chat.completions.create(**kwargs)
        raise


def _mensajes_anthropic(mensajes):
    """Separa el system y une turnos seguidos del mismo rol (Anthropic exige alternar)."""
    sistema = []
    turnos: list[dict] = []
    for mensaje in mensajes:
        rol = mensaje.get("role")
        contenido = mensaje.get("content") or ""
        if rol == "system":
            sistema.append(contenido)
            continue
        rol = "assistant" if rol == "assistant" else "user"
        if turnos and turnos[-1]["role"] == rol:
            turnos[-1]["content"] += "\n\n" + contenido
        else:
            turnos.append({"role": rol, "content": contenido})
    if turnos and turnos[0]["role"] == "assistant":
        turnos.insert(0, {"role": "user", "content": "(continuación)"})
    return "\n\n".join(sistema), turnos


def _headers_anthropic(cfg: ConfigPropia) -> dict:
    return {
        "x-api-key": cfg.api_key,
        "anthropic-version": _ANTHROPIC_VERSION,
        "content-type": "application/json",
    }


def listar_modelos(cfg: ConfigPropia, maximo: int = 10) -> list[str]:
    """Modelos que la key del usuario puede usar (para sugerirlos si el elegido no existe).
    Si el proveedor no lo permite o falla, devuelve una lista vacía."""
    try:
        if cfg.proveedor == "anthropic":
            respuesta = httpx.get(
                "https://api.anthropic.com/v1/models",
                headers=_headers_anthropic(cfg),
                params={"limit": maximo},
                timeout=20.0,
            )
            respuesta.raise_for_status()
            return [m["id"] for m in respuesta.json().get("data", []) if m.get("id")][:maximo]
        if cfg.proveedor == "gemini":
            from google import genai

            nombres = []
            for modelo in genai.Client(api_key=cfg.api_key).models.list():
                nombre = (getattr(modelo, "name", "") or "").removeprefix("models/")
                acciones = getattr(modelo, "supported_actions", None) or []
                if nombre and (not acciones or "generateContent" in acciones):
                    nombres.append(nombre)
            return sorted(nombres, reverse=True)[:maximo]
        ids = [m.id for m in _cliente_openai(cfg).models.list().data]
        return sorted(ids, reverse=True)[:maximo]
    except Exception:  # noqa: BLE001
        return []


def _post_anthropic(cfg: ConfigPropia, cuerpo: dict) -> str:
    cuerpo = {"model": cfg.modelo, "max_tokens": 16000, **cuerpo}
    respuesta = httpx.post(
        _ANTHROPIC_URL, headers=_headers_anthropic(cfg), json=cuerpo, timeout=_TIMEOUT
    )
    # Algunos modelos con razonamiento no aceptan "temperature": se reintenta sin ella.
    if respuesta.status_code == 400 and "temperature" in respuesta.text.lower():
        cuerpo.pop("temperature", None)
        respuesta = httpx.post(
            _ANTHROPIC_URL, headers=_headers_anthropic(cfg), json=cuerpo, timeout=_TIMEOUT
        )
    respuesta.raise_for_status()
    datos = respuesta.json()
    return "".join(
        bloque.get("text", "") for bloque in datos.get("content", []) if bloque.get("type") == "text"
    )


def texto_propio(cfg: ConfigPropia, mensajes, temperature: float = 0.3) -> str:
    """Chat de texto con el proveedor del usuario."""
    try:
        if cfg.proveedor == "gemini":
            from google import genai
            from google.genai import types as genai_types

            from app.services.ia_clients import texto_de_mensajes

            respuesta = genai.Client(api_key=cfg.api_key).models.generate_content(
                model=cfg.modelo,
                contents=texto_de_mensajes(mensajes),
                config=genai_types.GenerateContentConfig(temperature=temperature),
            )
            texto = respuesta.text or ""
        elif cfg.proveedor == "anthropic":
            sistema, turnos = _mensajes_anthropic(mensajes)
            cuerpo: dict = {"messages": turnos, "temperature": temperature}
            if sistema:
                cuerpo["system"] = sistema
            texto = _post_anthropic(cfg, cuerpo)
        else:
            respuesta = _crear_openai(
                _cliente_openai(cfg),
                model=cfg.modelo,
                messages=mensajes,
                temperature=temperature,
            )
            texto = respuesta.choices[0].message.content or ""
    except ErrorProveedor:
        raise
    except Exception as exc:  # noqa: BLE001
        raise ErrorProveedor(_mensaje_error(exc, cfg)) from exc
    texto = texto.strip()
    if not texto:
        raise ErrorProveedor("el modelo devolvió una respuesta vacía")
    return texto


def imagen_propia(cfg: ConfigPropia, prompt: str, image_bytes: bytes, mime_type: str) -> str:
    """Envía la imagen + instrucciones y devuelve el texto (se espera JSON)."""
    datos_b64 = base64.b64encode(image_bytes).decode()
    try:
        if cfg.proveedor == "gemini":
            from google import genai
            from google.genai import types as genai_types

            respuesta = genai.Client(api_key=cfg.api_key).models.generate_content(
                model=cfg.modelo,
                contents=[genai_types.Part.from_bytes(data=image_bytes, mime_type=mime_type), prompt],
                config=genai_types.GenerateContentConfig(
                    response_mime_type="application/json", temperature=0.0
                ),
            )
            texto = respuesta.text or ""
        elif cfg.proveedor == "anthropic":
            texto = _post_anthropic(
                cfg,
                {
                    "temperature": 0.0,
                    "messages": [
                        {
                            "role": "user",
                            "content": [
                                {
                                    "type": "image",
                                    "source": {"type": "base64", "media_type": mime_type, "data": datos_b64},
                                },
                                {"type": "text", "text": prompt},
                            ],
                        }
                    ],
                },
            )
        else:
            respuesta = _crear_openai(
                _cliente_openai(cfg),
                model=cfg.modelo,
                temperature=0.0,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {
                                "type": "image_url",
                                "image_url": {"url": f"data:{mime_type};base64,{datos_b64}"},
                            },
                        ],
                    }
                ],
            )
            texto = respuesta.choices[0].message.content or ""
    except ErrorProveedor:
        raise
    except Exception as exc:  # noqa: BLE001
        mensaje = _mensaje_error(exc, cfg)
        if getattr(exc, "status_code", None) == 400 or (
            isinstance(exc, httpx.HTTPStatusError) and exc.response.status_code == 400
        ):
            mensaje = "el modelo no pudo leer la imagen (puede que no acepte imágenes)"
        raise ErrorProveedor(mensaje) from exc
    if not texto.strip():
        raise ErrorProveedor("el modelo devolvió una respuesta vacía")
    return texto
