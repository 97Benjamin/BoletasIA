<p align="center">
  <img src="frontend/assets/images/icon.png" alt="Logo de BitácoraFin" width="120" />
</p>

<h1 align="center">BitácoraFin</h1>

<p align="center">
  <b>Tus finanzas personales, claras y al día.</b><br />
  Escanea tus boletas, controla tus cuentas y pregúntale a un asesor con IA.
</p>

<p align="center">
  <a href="https://bitacorafin.onrender.com"><b>Ver la app en vivo →</b></a>
</p>

---

## ¿Qué es?

BitácoraFin es una app de **finanzas personales** para Chile (montos en pesos chilenos). Su diferencia es que **lee las boletas con IA**: tomas una foto y la app extrae el comercio, la fecha, el total y cada artículo con su categoría, listo para guardar.

Funciona en **web, Android e iOS** con una sola base de código (Expo / React Native).

## Funcionalidades

**Cuentas y movimientos**
- Cuentas de efectivo, débito, crédito (con cupo, día de corte y de pago) y ahorro.
- Créditos de consumo vinculados a una cuenta bancaria, con fecha de desembolso, cálculo editable de cuota y seguimiento mensual hasta completar el plazo.
- Gastos, ingresos y **transferencias** entre cuentas (incluye pago y avance de tarjeta). Se muestran como un solo movimiento y se editan o eliminan en conjunto; nunca cuentan como gasto ni ingreso.
- El desembolso de un crédito aumenta el saldo de la cuenta, pero no se cuenta como ingreso real.
- Gastos detallados por **artículo**, cada uno con su categoría, subcategoría y etiquetas.
- **Recurrentes** mensuales (arriendo, suscripciones, sueldo) que se confirman con un toque.
- Las cuentas **nunca quedan en negativo**: la base de datos rechaza cualquier movimiento que las deje bajo cero.

**Escaneo de boletas con IA**
- Foto o imagen de la boleta → comercio, fecha, total y artículos categorizados.
- Revisión y edición antes de guardar.

**Análisis**
- **Estado de resultados** día a día: el total de tus cuentas a lo largo del mes.
- Gráficos de **ingresos** y **gastos** acumulados del mes, con detalle al pasar el mouse o el dedo.
- **Desglose de gastos** por categoría, subcategoría o etiqueta; al tocar una barra se abren esos movimientos ya filtrados.
- Filtros de movimientos por fecha, tipo, cuenta, categoría, subcategoría y etiquetas, con totales de lo filtrado.
- **Presupuestos** mensuales por categoría, subcategoría o etiqueta, con alertas al acercarse o pasarse.

**Asesor financiero con IA**
- Chat con historial que responde sobre tus propios datos: cuánto gastaste, en qué, dónde recortar, cómo ahorrar.
- Los totales se calculan en el servidor con todas tus transacciones, para que la IA no invente montos.

**IA gratis o propia**
- Por defecto usa modelos gratuitos (Gemini, Groq y OpenRouter) con respaldo automático entre ellos.
- Cada usuario puede usar **su propia API key** (Gemini, OpenAI, Anthropic, OpenRouter, Groq o cualquier API compatible con OpenAI). La key se guarda **cifrada** en el servidor y nunca vuelve al dispositivo; si falla, la app usa los modelos gratis y avisa.

**Personalización**
- Categorías, subcategorías y etiquetas propias (también bajo las categorías por defecto).
- Modo claro y oscuro.

## Tecnologías

| Capa | Tecnología |
|---|---|
| App (web y móvil) | [Expo](https://expo.dev) SDK 57, React Native, Expo Router, TypeScript, react-native-svg (gráficos propios) |
| Backend | Python, [FastAPI](https://fastapi.tiangolo.com), Uvicorn / Gunicorn |
| Base de datos y autenticación | [Supabase](https://supabase.com) (PostgreSQL, Auth, Storage, Row Level Security, triggers) |
| IA | Google Gemini (`google-genai`), Groq y OpenRouter (SDK `openai`), Anthropic (HTTP con `httpx`) |
| Seguridad | Cifrado Fernet (`cryptography`) para las API keys de los usuarios |
| Despliegue | [Render](https://render.com): backend como Web Service y la web como sitio estático (`render.yaml`) |

## Arquitectura

```
┌────────────────────┐      Supabase JS (RLS)      ┌──────────────────────┐
│  App Expo          │ ──────────────────────────► │  Supabase            │
│  (web / Android /  │                             │  PostgreSQL + Auth   │
│   iOS)             │ ──┐                         │  + Storage           │
└────────────────────┘   │  HTTPS + JWT del usuario└──────────▲───────────┘
                         ▼                                    │ (mismo JWT:
                ┌────────────────────┐                        │  respeta RLS)
                │  API FastAPI       │ ───────────────────────┘
                │  · leer boletas    │
                │  · asesor IA       │ ──► Gemini · Groq · OpenRouter
                │  · ajustes de IA   │     o el proveedor propio del usuario
                └────────────────────┘
```

- La app lee y escribe sus datos directo en Supabase; las reglas **Row Level Security** garantizan que cada usuario solo vea lo suyo.
- El backend solo se usa para lo que requiere secretos o IA. Recibe el token del usuario y consulta Supabase **con ese mismo token**, por lo que también queda sujeto a RLS (no usa la clave `service_role`).
- Los saldos de las cuentas los mantiene la base de datos con triggers, no la app.

## Estructura del proyecto

```
├── frontend/                 App Expo (web, Android, iOS)
│   ├── app/(auth)/           Login y registro
│   ├── app/(tabs)/           Mi cuenta, Escanear, Ingresos y gastos, Transacciones, Asistente IA
│   ├── components/           Gráficos, ajustes de IA, selector de fecha, tema, etc.
│   └── src/                  Cliente de Supabase y utilidades
├── BackEnd_Boleta/           API FastAPI
│   └── app/
│       ├── api/routes/       /gastos (boletas) y /ia (asesor y ajustes)
│       └── services/         Proveedores de IA, lectura de boletas, cifrado
├── supabase/migrations/      Cambios de base de datos (SQL)
└── render.yaml               Despliegue del sitio web en Render
```

## Cómo ejecutarlo localmente

### Requisitos
- Node.js 20+ y npm
- Python 3.9+
- Un proyecto de [Supabase](https://supabase.com) con el esquema y las migraciones de `supabase/migrations/`
- Al menos una API key gratuita de IA (Gemini, Groq u OpenRouter)

### Backend

```bash
cd BackEnd_Boleta
python -m venv .venv
# Windows: .venv\Scripts\activate    ·    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Variables de entorno (archivo `BackEnd_Boleta/.env`, que no se sube al repositorio):

| Variable | Para qué |
|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Conexión a Supabase (clave pública `anon`) |
| `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` | Modelos gratis (basta con una) |
| `GEMINI_MODELO`, `GROQ_MODELO`, `OPENROUTER_MODELO`, `OPENROUTER_MODELO_BOLETAS` | Opcional: cambiar los modelos por defecto |
| `IA_KEYS_SECRET` | Clave Fernet para cifrar las API keys de los usuarios |
| `CORS_ORIGINS` | Dominios del frontend permitidos, separados por coma |

Para generar `IA_KEYS_SECRET`:

```bash
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

### App

```bash
cd frontend
npm install
cp .env.example .env    # y pon la URL del backend en EXPO_PUBLIC_API_URL
npx expo start
```

Presiona `w` para abrir la versión web, o escanea el código QR con Expo Go o un build de desarrollo.

> Las variables `EXPO_PUBLIC_*` se incrustan al compilar: si cambias `.env`, reinicia con `npx expo start -c`.

## Despliegue

- **Backend:** Web Service de Render (Python) desde `BackEnd_Boleta`, con las variables de entorno de arriba.
- **Web:** sitio estático definido en [`render.yaml`](render.yaml) (`npx expo export -p web` → `dist`). Se crea en Render con **New → Blueprint**.
- **Base de datos:** ejecutar los archivos de `supabase/migrations/` en el editor SQL de Supabase, en orden.

## Autor

Desarrollado por **Benjamin Araneda** · [github.com/97Benjamin](https://github.com/97Benjamin)
