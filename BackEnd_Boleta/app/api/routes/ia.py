import os
import asyncio
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from dotenv import load_dotenv

from app.api.dependencies import get_supabase_client
from app.services.ajustes_ia import config_propia, leer_fila
from app.services.cifrado import cifrado_disponible, cifrar, descifrar
from app.services.ia_clients import generar_texto_con_ajustes
from app.services.proveedores import (
    NOMBRES,
    PROVEEDORES,
    ConfigPropia,
    ErrorProveedor,
    texto_propio,
    validar_base_url,
)

from typing import Optional

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

router = APIRouter(prefix="/ia", tags=["ia"])

MAX_LONGITUD_PREGUNTA = 500
LIMITE_TRANSACCIONES = 90
# Solo las transacciones más recientes incluyen su detalle de artículos
# (protege el límite de tokens por minuto del plan free de Groq):
LIMITE_TRANSACCIONES_CON_ARTICULOS = 30
LIMITE_ARTICULOS_POR_TRANSACCION = 25

INSTRUCCIONES = """
Eres el asesor financiero personal de un usuario de la app BoletasIA.
Responde SIEMPRE en español de Chile y en pesos chilenos.
Importante con los números: los montos usan formato chileno, el punto es
separador de miles (1.046 = mil cuarenta y seis) y la coma es decimal.
BoletasIA registra transacciones y cada una puede tener ARTÍCULOS
(productos individuales con su precio y su propia categoría).
La categoría de la transacción es una vista general de la compra; las
categorías de los ARTÍCULOS dicen a qué es cada producto (ejemplo: la
compra de supermercado es "Alimentos" y cada artículo es un lácteo, una
fruta, etc.).
Si te preguntan por los productos de una compra, lista los ARTÍCULOS de
esa transacción con sus precios exactos tal como aparecen en los datos.
MUY IMPORTANTE SOBRE TRANSFERENCIAS:
- Las transferencias entre cuentas del mismo usuario (movimientos cuyo
  comercio empieza con "Transferencia ... → ...", "Pago tarjeta ..." o
  "Avance tarjeta ...") son MOVIMIENTOS INTERNOS: NUNCA son ingresos ni
  gastos, aunque en la base de datos se guarden como un par de filas
  (una de tipo gasto y otra de tipo ingreso por el mismo monto).
- No las sumes en totales de gasto ni de ingreso, no las incluyas en el
  desglose por categoría ni en "comercios donde gastaste".
- Un pago de tarjeta de crédito o un avance de tarjeta tampoco es gasto ni
  ingreso: solo mueve deuda/cupo entre cuentas.
- Si te preguntan por transferencias, descríbelas aparte como movimientos
  internos, sin mezclarlas con gastos o ingresos.
- Si el usuario pregunta "cuánto gasté" o "cuánto ingresé", responde con los
  totales reales (sin transferencias). Si en el resumen aparecen secciones de
  transferencias, menciónalas solo si aportan a la pregunta.
Base cada respuesta en los DATOS DEL USUARIO entregados a continuación:
no inventes movimientos, montos ni fechas que no estén en los datos.
Si la información no alcanza para responder algo, dilo explícitamente.
Entrega consejos prácticos y concretos (máximo ~200 palabras),
usando listas o viñetas cuando ayuden.
"""

SUGERENCIAS = [
    "¿Cuánto gasté este mes y en qué?",
    "¿Cuál es mi categoría con más gastos?",
    "¿Cuánto tengo disponible en mis cuentas?",
    "¿Dónde puedo recortar gastos?",
    "¿Cómo puedo empezar a ahorrar más?",
]


class ConsultaRequest(BaseModel):
    pregunta: str
    chat_id: Optional[int] = None


class ConsultaRespuesta(BaseModel):
    respuesta: str
    chat_id: int
    # Aviso cuando el proveedor propio del usuario falló y se usaron los gratis.
    aviso_ia: Optional[str] = None


def _ahora() -> str:
    return datetime.now(timezone.utc).isoformat()


def _pesos(valor) -> str:
    try:
        return f"${float(valor):,.0f}".replace(",", ".")
    except (TypeError, ValueError):
        return "$0"


def _texto(valor) -> str:
    return str(valor) if valor else ""


def _es_transferencia(nombre_comercio) -> bool:
    """Detecta movimientos internos creados por la app.

    Las transferencias se guardan como un par gasto+ingreso con un comercio
    llamado "Transferencia <origen> → <destino>", y los pagos/avances de
    tarjeta como "Pago Tarjeta · <cuenta>" / "Avance Tarjeta · <cuenta>".
    Ninguno de estos movimientos es un ingreso o gasto real.
    """
    nombre = _texto(nombre_comercio).strip().lower()
    if nombre.startswith("transferencia ") and "→" in nombre:
        return True
    return nombre.startswith(("pago tarjeta", "avance tarjeta"))


def _construir_contexto(supabase, user_id: str) -> str:
    secciones: list[str] = []

    cuentas = (
        supabase.table("cuentas")
        .select("id,nombre,tipo,banco,saldo_actual,cupo,dia_corte,dia_pago,tasa_crecimiento")
        .eq("user_id", user_id)
        .execute()
    ).data or []

    if cuentas:
        lineas = ["CUENTAS:"]
        for cuenta in cuentas:
            banco = _texto(cuenta.get("banco"))
            tipo = _texto(cuenta.get("tipo")) or "sin tipo"
            detalle = f" [{tipo}{', ' + banco if banco else ''}]"
            sal = cuenta.get("saldo_actual")
            cupo = cuenta.get("cupo")
            if tipo == "credito" and cupo is not None:
                disponible = float(sal or 0)
                cupo_f = float(cupo)
                deuda = max(cupo_f - disponible, 0)
                corte = cuenta.get("dia_corte")
                pago = cuenta.get("dia_pago")
                ciclo = f" · Corte día {corte}" if corte else ""
                ciclo += f" · Pago día {pago}" if pago else ""
                lineas.append(
                    f"- {cuenta.get('nombre')}: Cupo {_pesos(cupo_f)} · Deuda {_pesos(deuda)} · "
                    f"Disponible {_pesos(disponible)}{detalle}{ciclo}"
                )
            else:
                lineas.append(
                    f"- {cuenta.get('nombre')}: {_pesos(sal)}{detalle}"
                )
        secciones.append("\n".join(lineas))
    else:
        secciones.append("CUENTAS: el usuario aún no tiene cuentas registradas.")

    filas = (
        supabase.table("transacciones")
        .select("id,fecha,total,tipo,frecuencia,comercio_id,categoria_id,cuenta_id")
        .eq("user_id", user_id)
        .order("fecha", desc=True)
        .limit(LIMITE_TRANSACCIONES)
        .execute()
    ).data or []

    if not filas:
        secciones.append(
            "TRANSACCIONES: el usuario todavía no tiene transacciones registradas."
        )
        return "\n\n".join(secciones)

    comercio_ids = sorted({t["comercio_id"] for t in filas if t.get("comercio_id")})
    categoria_ids = sorted({t["categoria_id"] for t in filas if t.get("categoria_id")})
    cuenta_ids = sorted({t["cuenta_id"] for t in filas if t.get("cuenta_id")})

    comercios: dict = {}
    if comercio_ids:
        resultado = (
            supabase.table("comercios")
            .select("id,nombre")
            .in_("id", comercio_ids)
            .execute()
        )
        comercios = {r["id"]: _texto(r.get("nombre")) for r in (resultado.data or [])}

    # ARTÍCULOS (detalle de boleta) de las transacciones más recientes.
    ids_recientes = [
        fila["id"] for fila in reversed(filas)
    ][:LIMITE_TRANSACCIONES_CON_ARTICULOS]
    articulos: dict = {}
    ids_categ_articulo: set = set()
    if ids_recientes:
        resultado = (
            supabase.table("transaccion_items")
            .select("transaccion_id,producto,precio,categoria_id")
            .in_("transaccion_id", ids_recientes)
            .execute()
        )
        for articulo in resultado.data or []:
            articulos.setdefault(articulo["transaccion_id"], []).append(articulo)
            if articulo.get("categoria_id"):
                ids_categ_articulo.add(articulo["categoria_id"])

    categoria_ids = sorted(set(categoria_ids) | ids_categ_articulo)

    categorias: dict = {}
    if categoria_ids:
        resultado = (
            supabase.table("categorias")
            .select("id,nombre")
            .in_("id", categoria_ids)
            .execute()
        )
        categorias = {r["id"]: _texto(r.get("nombre")) for r in (resultado.data or [])}

    nombres_cuentas: dict = {}
    if cuenta_ids:
        resultado = (
            supabase.table("cuentas")
            .select("id,nombre")
            .in_("id", cuenta_ids)
            .execute()
        )
        nombres_cuentas = {r["id"]: _texto(r.get("nombre")) for r in (resultado.data or [])}

    # Agrupa las transferencias (par gasto+ingreso) para mostrarlas una sola
    # vez y marcarlas como movimientos internos.
    pares_transferencia: dict[tuple, dict[str, list]] = {}
    for fila in filas:
        nombre_comercio = comercios.get(fila.get("comercio_id"), "")
        if not _es_transferencia(nombre_comercio):
            continue
        clave = (
            _texto(fila.get("fecha"))[:10],
            str(fila.get("total")),
            fila.get("comercio_id"),
        )
        par = pares_transferencia.setdefault(clave, {"gasto": [], "ingreso": []})
        tipo_fila = _texto(fila.get("tipo"))
        if tipo_fila == "ingreso":
            par["ingreso"].append(fila)
        else:
            par["gasto"].append(fila)

    detalle = ["TRANSACCIONES RECIENTES (más antiguas primero, hasta la más reciente):"]
    transferencias_emitidas: set[tuple] = set()
    for fila in reversed(filas):
        comercio = comercios.get(fila.get("comercio_id"), "Comercio sin nombre")
        categoria = categorias.get(fila.get("categoria_id"), "Sin categoría")
        cuenta = nombres_cuentas.get(fila.get("cuenta_id"), "Cuenta sin nombre")
        if _es_transferencia(comercio):
            clave = (
                _texto(fila.get("fecha"))[:10],
                str(fila.get("total")),
                fila.get("comercio_id"),
            )
            if clave in transferencias_emitidas:
                continue
            transferencias_emitidas.add(clave)
            par = pares_transferencia.get(clave, {})
            origen_fila = (par.get("gasto") or [None])[0]
            destino_fila = (par.get("ingreso") or [None])[0]
            origen = (
                nombres_cuentas.get(origen_fila.get("cuenta_id"), "Cuenta origen")
                if origen_fila
                else "Cuenta origen"
            )
            destino = (
                nombres_cuentas.get(destino_fila.get("cuenta_id"), "Cuenta destino")
                if destino_fila
                else "Cuenta destino"
            )
            veces = max(len(par.get("gasto", [])), 1)
            sufijo = f" (x{veces})" if veces > 1 else ""
            detalle.append(
                f"- {_texto(fila.get('fecha'))[:10]} | {comercio} | "
                f"{_pesos(fila.get('total'))}{sufijo} | "
                f"TRANSFERENCIA (movimiento interno, NO es gasto ni ingreso) | "
                f"{origen} → {destino}"
            )
            continue
        detalle.append(
            f"- {_texto(fila.get('fecha'))[:10]} | {comercio} | {_pesos(fila.get('total'))} | "
            f"{categoria} | {_texto(fila.get('tipo')) or 'gasto'} | {cuenta}"
        )
        articulos_fila = articulos.get(fila.get("id")) or []
        if articulos_fila:
            detalle.append("  ARTÍCULOS DE ESTA COMPRA:")
            for articulo in articulos_fila[:LIMITE_ARTICULOS_POR_TRANSACCION]:
                cat_articulo = categorias.get(
                    articulo.get("categoria_id"), "Sin categoría"
                )
                detalle.append(
                    f"  - {_texto(articulo.get('producto'))} | "
                    f"{_pesos(articulo.get('precio'))} | {cat_articulo}"
                )
            excedente = len(articulos_fila) - LIMITE_ARTICULOS_POR_TRANSACCION
            if excedente > 0:
                detalle.append(f"  ... y {excedente} artículos más")
    secciones.append("\n".join(detalle))

    por_mes_gasto: dict[str, float] = defaultdict(float)
    por_mes_ingreso: dict[str, float] = defaultdict(float)
    por_categoria: dict[str, float] = defaultdict(float)
    por_comercio: dict[str, list[float]] = defaultdict(lambda: [0.0, 0])
    transferencias_gasto: list[float] = []
    for fila in filas:
        monto = float(fila.get("total") or 0)
        mes = _texto(fila.get("fecha"))[:7] or "desconocido"
        tipo = _texto(fila.get("tipo"))
        nombre_comercio = comercios.get(fila.get("comercio_id"), "Comercio sin nombre")
        if _es_transferencia(nombre_comercio):
            # Movimiento interno: NUNCA suma como gasto ni ingreso.
            if tipo != "ingreso":
                transferencias_gasto.append(monto)
            continue
        if tipo == "ingreso":
            por_mes_ingreso[mes] += monto
            continue
        por_mes_gasto[mes] += monto
        por_categoria[
            categorias.get(fila.get("categoria_id"), "Sin categoría")
        ] += monto
        por_comercio[nombre_comercio][0] += monto
        por_comercio[nombre_comercio][1] += 1

    resumen = [
        "RESUMENES (sobre las transacciones anteriores, SIN transferencias):",
        "Gasto por mes (solo gastos reales):",
    ]
    resumen.extend(
        f"- {mes}: {_pesos(monto)}" for mes, monto in sorted(por_mes_gasto.items())
    )
    if not por_mes_gasto:
        resumen.append("- sin gastos reales registrados")
    resumen.append("Ingreso por mes (solo ingresos reales):")
    resumen.extend(
        f"- {mes}: {_pesos(monto)}" for mes, monto in sorted(por_mes_ingreso.items())
    )
    if not por_mes_ingreso:
        resumen.append("- sin ingresos reales registrados")
    resumen.append("Gasto por categoría (solo gastos reales):")
    resumen.extend(
        f"- {nombre}: {_pesos(monto)}"
        for nombre, monto in sorted(por_categoria.items(), key=lambda item: -item[1])
    )
    if not por_categoria:
        resumen.append("- sin gastos reales registrados")
    resumen.append("Comercios donde más gastaste (solo gastos reales):")
    resumen.extend(
        f"- {nombre}: {_pesos(total)} en {int(veces)} compras"
        for nombre, (total, veces) in sorted(
            por_comercio.items(), key=lambda item: -item[1][0]
        )[:10]
    )
    if not por_comercio:
        resumen.append("- sin gastos reales registrados")
    if transferencias_gasto:
        resumen.append(
            "TRANSFERENCIAS ENTRE CUENTAS (movimientos internos, NO son gasto ni ingreso): "
            f"{len(transferencias_gasto)} transferencias por "
            f"{_pesos(sum(transferencias_gasto))} en total. "
            "No las sumes como gasto ni ingreso."
        )
    secciones.append("\n".join(resumen))

    # PRESUPUESTOS definidos por el usuario
    try:
        presupuestos_raw = (
            supabase.table("presupuestos")
            .select("id,nombre,monto_mensual")
            .eq("user_id", user_id)
            .execute()
        ).data or []
        if presupuestos_raw:
            lineas_pres = ["PRESUPUESTOS DEL USUARIO:"]
            for p in presupuestos_raw:
                nombre_p = _texto(p.get("nombre")) or "Sin nombre"
                monto_p = float(p.get("monto_mensual") or 0)
                lineas_pres.append(
                    f"- {nombre_p}: {_pesos(monto_p)} mensual"
                )
            secciones.append("\n".join(lineas_pres))
    except Exception:
        pass

    return "\n\n".join(secciones)


@router.get("/sugerencias")
def sugerencias() -> dict:
    return {"sugerencias": SUGERENCIAS}


@router.post("/consultar", response_model=ConsultaRespuesta)
async def consultar(
    consulta: ConsultaRequest,
    supabase_y_usuario: tuple = Depends(get_supabase_client),
) -> ConsultaRespuesta:
    supabase, user_id = supabase_y_usuario

    pregunta = consulta.pregunta.strip()[:MAX_LONGITUD_PREGUNTA]
    if not pregunta:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Escribe una pregunta para el asistente.",
        )

    # Resuelve el chat: valida el existente o crea uno nuevo
    chat_id = consulta.chat_id
    chat_nuevo = False
    titulo_actual = ""
    try:
        if chat_id is not None:
            existe = (
                supabase.table("chats")
                .select("id,titulo")
                .eq("id", chat_id)
                .limit(1)
                .execute()
            )
            filas_chat = existe.data or []
            if not filas_chat:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="El chat indicado no existe.",
                )
            titulo_actual = _texto(filas_chat[0].get("titulo"))
        else:
            creado = (
                supabase.table("chats")
                .insert({"titulo": pregunta[:40]})
                .select("id")
                .execute()
            )
            filas_chat = creado.data or []
            if not filas_chat or "id" not in filas_chat[0]:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="No se pudo crear el chat en Supabase.",
                )
            chat_id = int(filas_chat[0]["id"])
            chat_nuevo = True
    except HTTPException:
        raise
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"No se pudo preparar el chat: {exc}",
        ) from exc

    # Historial reciente de la conversación (últimos 6 mensajes)
    historial_mensajes: list[dict] = []
    try:
        previos = (
            supabase.table("chat_mensajes")
            .select("rol,contenido")
            .eq("chat_id", chat_id)
            .order("id", desc=True)
            .limit(6)
            .execute()
        )
        desde = list(reversed(previos.data or []))
        historial_mensajes = [
            {
                "role": "assistant" if m.get("rol") == "ia" else "user",
                "content": _texto(m.get("contenido"))[:500],
            }
            for m in desde
        ]
    except Exception as exc:  # noqa: BLE001
        print(f"[ia] sin historial de chat {chat_id}: {exc}")

    try:
        contexto = _construir_contexto(supabase, user_id)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"No se pudieron leer tus datos en Supabase: {exc}",
        ) from exc

    mensajes_ia = [
        {
            "role": "system",
            "content": f"{INSTRUCCIONES}\n\nDATOS DEL USUARIO:\n{contexto}",
        },
        *historial_mensajes,
        {"role": "user", "content": pregunta},
    ]

    propio, aviso_ajustes = config_propia(supabase, user_id)
    try:
        texto, aviso = await asyncio.to_thread(
            generar_texto_con_ajustes, mensajes_ia, 0.3, propio
        )
    except Exception as exc:  # noqa: BLE001
        if chat_nuevo and chat_id is not None:
            try:
                supabase.table("chats").delete().eq("id", chat_id).execute()
            except Exception:  # noqa: BLE001
                pass
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    if not texto:
        if chat_nuevo and chat_id is not None:
            try:
                supabase.table("chats").delete().eq("id", chat_id).execute()
            except Exception:  # noqa: BLE001
                pass
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="El asistente IA no devolvió respuesta. Intenta de nuevo.",
        )

    # Guardar el turno en el historial del chat
    try:
        supabase.table("chat_mensajes").insert(
            {"chat_id": chat_id, "rol": "user", "contenido": pregunta}
        ).execute()
        supabase.table("chat_mensajes").insert(
            {"chat_id": chat_id, "rol": "ia", "contenido": texto}
        ).execute()
        campos: dict = {"actualizado_en": _ahora()}
        if not titulo_actual or titulo_actual == "Nuevo chat":
            campos["titulo"] = pregunta[:40]
        supabase.table("chats").update(campos).eq("id", chat_id).execute()
    except Exception as exc:  # noqa: BLE001
        print(f"[ia] no se pudo guardar el turno en {chat_id}: {exc}")

    return ConsultaRespuesta(
        respuesta=texto, chat_id=chat_id, aviso_ia=aviso or aviso_ajustes
    )


# ---- Ajustes de IA del usuario (modelos gratis o proveedor propio) ----
# La API key solo entra por PUT y se guarda cifrada; nunca se devuelve.

MODELOS_SUGERIDOS = {
    "gemini": "gemini-2.5-flash",
    "openai": "gpt-4.1-mini",
    "anthropic": "claude-sonnet-4-5",
    "openrouter": "google/gemini-2.5-flash",
    "groq": "meta-llama/llama-4-scout-17b-16e-instruct",
    "compatible": "",
}


class AjustesIARespuesta(BaseModel):
    modo: str
    proveedor: Optional[str] = None
    modelo: Optional[str] = None
    base_url: Optional[str] = None
    api_key_ultimos4: Optional[str] = None
    cifrado_disponible: bool
    proveedores: list[dict]


class AjustesIARequest(BaseModel):
    modo: str
    proveedor: Optional[str] = None
    modelo: Optional[str] = None
    base_url: Optional[str] = None
    # Vacía = mantener la key ya guardada (solo si no cambia el proveedor).
    api_key: Optional[str] = None


def _respuesta_ajustes(fila: Optional[dict]) -> AjustesIARespuesta:
    fila = fila or {}
    return AjustesIARespuesta(
        modo=fila.get("modo") or "gratis",
        proveedor=fila.get("proveedor"),
        modelo=fila.get("modelo"),
        base_url=fila.get("base_url"),
        api_key_ultimos4=fila.get("api_key_ultimos4") if fila.get("api_key_cifrada") else None,
        cifrado_disponible=cifrado_disponible(),
        proveedores=[
            {"id": p, "nombre": NOMBRES[p], "modelo_sugerido": MODELOS_SUGERIDOS[p]}
            for p in PROVEEDORES
        ],
    )


@router.get("/ajustes", response_model=AjustesIARespuesta)
def obtener_ajustes(
    supabase_y_usuario: tuple = Depends(get_supabase_client),
) -> AjustesIARespuesta:
    supabase, user_id = supabase_y_usuario
    return _respuesta_ajustes(leer_fila(supabase, user_id))


def _guardar_fila(supabase, user_id: str, campos: dict) -> dict:
    try:
        resultado = (
            supabase.table("ajustes_ia")
            .upsert({"user_id": user_id, **campos}, on_conflict="user_id")
            .execute()
        )
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                "No se pudieron guardar los ajustes de IA. ¿Ejecutaste la migración "
                f"ajustes_ia en Supabase? ({str(exc)[:160]})"
            ),
        ) from exc
    filas = resultado.data or []
    return filas[0] if filas else {"user_id": user_id, **campos}


@router.put("/ajustes", response_model=AjustesIARespuesta)
async def guardar_ajustes(
    ajustes: AjustesIARequest,
    supabase_y_usuario: tuple = Depends(get_supabase_client),
) -> AjustesIARespuesta:
    supabase, user_id = supabase_y_usuario

    if ajustes.modo == "gratis":
        # Se conserva el proveedor/key guardados para poder volver a activarlos.
        fila = _guardar_fila(supabase, user_id, {"modo": "gratis"})
        return _respuesta_ajustes(fila)

    if ajustes.modo != "propio":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Modo inválido.")
    if not cifrado_disponible():
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "El servidor no tiene configurado el cifrado (IA_KEYS_SECRET), "
            "así que no puede guardar API keys.",
        )
    proveedor = (ajustes.proveedor or "").strip()
    if proveedor not in PROVEEDORES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Elige un proveedor válido.")
    modelo = (ajustes.modelo or "").strip()
    if not modelo or len(modelo) > 200:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Escribe el nombre del modelo.")

    base_url = None
    if proveedor == "compatible":
        try:
            base_url = await asyncio.to_thread(validar_base_url, ajustes.base_url or "")
        except ValueError as exc:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc

    api_key = (ajustes.api_key or "").strip()
    actual = leer_fila(supabase, user_id) or {}
    if not api_key:
        # Reusar la key guardada solo si es del mismo proveedor.
        if actual.get("proveedor") == proveedor and actual.get("api_key_cifrada"):
            api_key = descifrar(actual["api_key_cifrada"]) or ""
        if not api_key:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Pega tu API key.")
    if len(api_key) > 500:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "La API key es demasiado larga.")

    # Prueba corta antes de guardar: si la key o el modelo no sirven, no se guarda.
    prueba = ConfigPropia(proveedor=proveedor, modelo=modelo, api_key=api_key, base_url=base_url)
    try:
        await asyncio.to_thread(
            texto_propio,
            prueba,
            [{"role": "user", "content": "Responde solo con la palabra: ok"}],
            0.0,
        )
    except ErrorProveedor as exc:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, f"No se pudo usar tu proveedor: {exc}."
        ) from exc

    fila = _guardar_fila(
        supabase,
        user_id,
        {
            "modo": "propio",
            "proveedor": proveedor,
            "modelo": modelo,
            "base_url": base_url,
            "api_key_cifrada": cifrar(api_key),
            "api_key_ultimos4": api_key[-4:],
        },
    )
    return _respuesta_ajustes(fila)


@router.delete("/ajustes/key", response_model=AjustesIARespuesta)
def borrar_key(
    supabase_y_usuario: tuple = Depends(get_supabase_client),
) -> AjustesIARespuesta:
    supabase, user_id = supabase_y_usuario
    fila = _guardar_fila(
        supabase,
        user_id,
        {
            "modo": "gratis",
            "proveedor": None,
            "modelo": None,
            "base_url": None,
            "api_key_cifrada": None,
            "api_key_ultimos4": None,
        },
    )
    return _respuesta_ajustes(fila)
