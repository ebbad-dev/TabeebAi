# Tabib AI — Architecture

## Overview

Tabib AI is a modular monolith: one FastAPI application serves both the compiled React frontend and
all backend APIs. External state lives entirely in Supabase PostgreSQL. AI providers are called
server-side only; API keys never reach the browser.

---

## Component Map

```
Browser
  └── React SPA (Vite build, served as static files by FastAPI)
        └── /api/* → FastAPI
              ├── Auth router
              ├── Doctors router
              ├── Appointments router
              ├── Chat router          → AI Service (OpenRouter → Groq fallback)
              ├── Actions router
              └── Reception router
                    └── All routers → SQLAlchemy 2 → Supabase PostgreSQL
```

---

## Frontend

| Concern | Choice |
|---------|--------|
| Framework | React 18 + TypeScript |
| Build tool | Vite |
| Styling | Tailwind CSS + design tokens from `design.md` |
| Icons | Lucide React |
| HTTP client | Native `fetch` / thin wrapper |
| Routing | React Router v6 |

The frontend calls only relative `/api` routes in production. No CORS configuration needed in that
deployment. During local development, Vite proxies `/api` to `localhost:8000`.

---

## Backend

| Concern | Choice |
|---------|--------|
| Framework | FastAPI + Pydantic v2 |
| ORM | SQLAlchemy 2 (async) |
| Migrations | Alembic |
| Auth | JWT (python-jose) with role enforcement |
| Password hashing | bcrypt (passlib) |

All business logic sits in `backend/app/services/`. Routers in `backend/app/api/` are thin
coordinators only — no SQL, no AI calls directly in routers.

---

## Database

Supabase PostgreSQL. Minimum tables:

| Table | Purpose |
|-------|---------|
| `users` | Patient and reception accounts |
| `doctors` | Clinic doctor configuration |
| `appointments` | Booked, cancelled and completed appointments |
| `conversations` | Per-patient chat sessions |
| `messages` | Chat turn history |
| `pending_actions` | Unconfirmed booking/reschedule/cancel proposals |
| `change_logs` | Appointment mutation audit trail |

**Key constraints:**
- UUID primary keys everywhere
- Partial unique index on `(doctor_id, start_at)` where `status = 'BOOKED'` to enforce double-booking
  prevention at database level
- All timestamps stored as UTC; displayed in `Asia/Karachi`

---

## AI Layer

```
Chat router
  └── AI Service (backend/app/services/ai/)
        ├── Provider abstraction
        ├── OpenRouter (primary)
        └── Groq (fallback)
              └── Returns structured Pydantic-validated output
```

The AI service **never** directly executes SQL or decides availability. It extracts intent and
parameters, then hands off to the scheduling service. If both providers fail, the endpoint returns
503 and no appointment state is modified.

---

## Scheduling Engine

Owned by Ebbad. Lives in `backend/app/services/appointments/`.

Laiba's chat service calls scheduling service functions — it does not re-implement availability
logic. There is **exactly one** scheduling engine.

---

## Optional Voice (Retell AI)

Planned post-P0. If implemented:
- Retell calls a backend webhook.
- Webhook verifies the Retell signature.
- Webhook calls the same scheduling and chat services as the HTTP chat endpoint.
- Patient identity comes only from the authenticated session, never from the voice transcript.

---

## Deployment

Single Docker container:
1. Vite builds the React SPA to `frontend/dist/`.
2. FastAPI mounts `frontend/dist/` as static files at `/`.
3. All `/api/*` routes are handled by FastAPI before the static-file catch-all.
4. PostgreSQL is external (Supabase); no database container needed.

Secrets are injected as environment variables at runtime. See `.env.example`.

---

## Security Boundaries

- JWT is verified on every protected request.
- Role (`PATIENT` / `RECEPTION`) is read from the verified token, never from the request body.
- Patients can only access their own appointments and conversations.
- Reception endpoints reject PATIENT tokens with 403.
- AI provider keys are server-side only; no key is ever sent to the browser.
- Demo reset is callable only by the RECEPTION role.
