# Tabib AI

An AI-powered medical appointment management system designed to streamline patient-doctor interactions through intelligent scheduling, real-time availability, and optional voice assistance.

---

## Product Vision

Tabib AI aims to reduce the friction in healthcare appointment management by giving patients a natural-language interface to book, reschedule, and cancel appointments — while giving clinics a smart reception dashboard to manage their daily flow.

---

## Infinity Hack'26

This project was initiated as part of **Infinity Hack'26**, a hackathon focused on building impactful AI-driven solutions. Tabib AI represents our team's entry in the healthcare automation category.

---

## Technology Stack

| Layer        | Technology                        |
|--------------|-----------------------------------|
| Frontend     | React + TypeScript + Vite         |
| Styling      | Tailwind CSS                      |
| Backend      | FastAPI (Python)                  |
| Database     | PostgreSQL via Supabase            |
| AI / LLM     | OpenRouter, Groq                  |
| Voice (planned) | Retell AI                      |

---

## Planned Features

- **AI Appointment Booking** — Conversational interface to book appointments with available doctors
- **Rescheduling & Cancellation** — Patients can modify or cancel existing bookings through the AI
- **Real-Time Doctor Availability** — Live availability checks before confirming any slot
- **Patient Confirmation Workflow** — Automated confirmation and reminder flow for patients
- **Reception Dashboard** — Staff-facing view to monitor and manage the day's appointments
- **Appointment History** — Patients can view their past and upcoming appointments
- **Double-Booking Prevention** — Backend logic to prevent conflicting appointment slots
- **AI Voice Assistant** *(optional)* — Voice-driven booking powered by Retell AI

> **Note:** The features listed above represent the intended product scope. Implementation is in progress and not all features are available yet.

---

## Project Structure

```
tabib-ai/
├── frontend/
│   ├── src/
│   │   ├── components/        # Shared UI (Button, StatusBadge, AuthProvider, RequireRole, ...)
│   │   ├── features/
│   │   │   ├── reception/     # Ebbad — reception dashboard, filters, history, reset
│   │   │   ├── patient/       # Laiba — patient dashboard (pending)
│   │   │   ├── chat/          # Laiba — AI assistant chat (pending)
│   │   │   └── appointments/  # Laiba — appointment confirmation UI (pending)
│   │   ├── pages/              # Route-level pages (LoginPage, PatientPlaceholder)
│   │   ├── services/           # apiClient.ts (fetch wrapper + JWT storage)
│   │   ├── hooks/               # useAuth
│   │   └── types/api.ts        # Shared TS types mirroring docs/API_CONTRACT.md
├── backend/
│   ├── app/
│   │   ├── api/                 # Routers: auth, doctors, appointments, actions, reception
│   │   ├── core/                 # config, security (JWT/bcrypt), dependencies
│   │   ├── models/                # SQLAlchemy models (one file per table)
│   │   ├── schemas/                # Pydantic request/response schemas
│   │   ├── services/
│   │   │   ├── appointments/        # Scheduling engine, booking/reschedule/cancel, confirmation
│   │   │   ├── ai/                   # Laiba — OpenRouter/Groq intent extraction (pending)
│   │   │   └── seed_service.py        # Idempotent demo seed + reset
│   │   └── tests/                      # pytest suite against the real Supabase DB
├── docs/                                 # API_CONTRACT.md, ARCHITECTURE.md, IMPLEMENTATION_PLAN.md
├── design-reference/                      # Stitch design source screens
├── Dockerfile                               # Multi-stage: builds frontend, serves it from FastAPI
├── .env.example
├── .gitignore
└── README.md
```

---

## Development Status

| Feature                                    | Status      | Owner  |
|---------------------------------------------|------------|--------|
| Auth (JWT, roles, demo accounts)              | Done       | Ebbad  |
| Doctors + availability engine                  | Done       | Ebbad  |
| Booking / reschedule / cancel proposals         | Done       | Ebbad  |
| Pending-action confirm/reject lifecycle          | Done       | Ebbad  |
| Double-booking prevention (DB partial index)      | Done       | Ebbad  |
| Change history                                     | Done       | Ebbad  |
| Reception dashboard + reset demo data                | Done       | Ebbad  |
| Docker deployment config                              | Done       | Ebbad  |
| AI chat (OpenRouter/Groq, intent extraction)            | Pending    | Laiba  |
| Patient dashboard + appointment UI                       | Pending    | Laiba  |
| Confirmation UI (chat-embedded)                            | Pending    | Laiba  |
| Voice assistant (Retell AI)                                  | Pending    | Laiba  |

The login screen currently shipped is a minimal functional placeholder so the app is testable
end-to-end; it is not the final Stitch-designed `/login` screen.

---

## Setup

### Prerequisites
- Python 3.12+ (project developed/tested on 3.14)
- Node.js 20+
- A Supabase PostgreSQL project (use the **Transaction pooler** connection string if your network
  can't reach the direct IPv6-only host — see `backend/.env.example`)

### Backend

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate        # or: source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env        # fill in DATABASE_URL and SECRET_KEY at minimum
uvicorn app.main:app --reload --port 8000
```

On startup the app creates all tables and seeds demo data automatically if the `appointments`
table is empty.

### Frontend

```bash
cd frontend
npm install
npm run dev     # proxies /api to http://localhost:8000
```

### Tests

```bash
cd backend
pytest app/tests/ -v
```

### Docker (production-style single container)

```bash
docker build -t tabib-ai .
docker run -p 8000:8000 --env-file backend/.env tabib-ai
```

---

## Environment Variables

See `.env.example` for the full list. Key ones:

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | Yes | SQLAlchemy URL, e.g. `postgresql+psycopg://user:pass@host:6543/postgres` |
| `SECRET_KEY` | Yes | JWT signing secret |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | Default 60 |
| `OPENROUTER_API_KEY` / `GROQ_API_KEY` | For AI chat | Used by Laiba's AI service |
| `CLINIC_NOW` | No | Defaults to the fixed demo clock `2026-12-15T09:00:00+05:00` |
| `CLINIC_TIMEZONE` | No | Defaults to `Asia/Karachi` |

---

## Demo Logins

All passwords: `Demo123!`

| Email | Role |
|---|---|
| reception@shifacare.example | RECEPTION |
| bilal@shifacare.example | PATIENT |
| usama@shifacare.example | PATIENT |
| rabia@shifacare.example | PATIENT |
| hira@shifacare.example | PATIENT |

---

## Known Limitations

- The `/api/chat` and `/api/chat/history` endpoints (AI conversational booking) are not yet
  implemented — the scheduling engine they depend on (`backend/app/services/appointments/`) is
  complete and tested, ready to be called from the chat layer.
- The patient dashboard and voice assistant are placeholders pending Laiba's feature work.
- `POST /api/auth/logout` is a client-side no-op (stateless JWT; no server-side token revocation
  list in this MVP).

---

## Team

Built for Infinity Hack'26 by Laiba Sarwar and Ebbad Ur Rehman.
