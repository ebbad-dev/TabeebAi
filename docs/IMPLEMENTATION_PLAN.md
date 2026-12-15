# Tabib AI — Implementation Plan & Ownership Boundaries

> Both developers build against the shared API contract in `docs/API_CONTRACT.md`.
> Neither developer may change shared interfaces without agreement from the other.

---

## Ownership Summary

| Area | Owner | Branch |
|------|-------|--------|
| Patient UI (login, dashboard, chat, appointments) | Laiba | `laiba-branch` |
| AI provider integration (OpenRouter, Groq) | Laiba | `laiba-branch` |
| Conversation orchestration | Laiba | `laiba-branch` |
| Confirmation UI (confirm / reject / alternatives) | Laiba | `laiba-branch` |
| Optional patient voice interface (Retell) | Laiba | `laiba-branch` |
| Authentication backend (JWT, roles, sessions) | Ebbad | `ebbad-branch` |
| Database schema, migrations, seed data | Ebbad | `ebbad-branch` |
| Doctor directory and schedule configuration | Ebbad | `ebbad-branch` |
| Availability engine (slot calculation) | Ebbad | `ebbad-branch` |
| Appointment CRUD and scheduling service | Ebbad | `ebbad-branch` |
| Pending-action lifecycle (confirm / expire) | Ebbad | `ebbad-branch` |
| Double-booking prevention (DB constraint + service) | Ebbad | `ebbad-branch` |
| Change history (audit log) | Ebbad | `ebbad-branch` |
| Reception dashboard UI | Ebbad | `ebbad-branch` |
| Demo reset endpoint and UI | Ebbad | `ebbad-branch` |
| Docker deployment configuration | Ebbad | `ebbad-branch` |
| Shared design system, tokens, base components | Both | merge to `main` |

---

## Laiba — Patient Experience + Conversational AI

### Directory ownership
```
frontend/src/features/patient/
frontend/src/features/chat/
frontend/src/features/appointments/
frontend/src/pages/   (patient routes)
backend/app/services/ai/
```

### Deliverables

#### Patient UI
- Login screen (shared with Ebbad's auth API)
- Patient dashboard: identity, clinic date, appointment summaries, entry points
- AI assistant chat: transcript, composer, progress states, provider-failure handling
- Confirmation UI: current/proposed appointment cards, confirm/reject, alternatives list
- My appointments: list with status badges, cancel entry point

#### AI backend service
- Provider abstraction (`backend/app/services/ai/`)
- OpenRouter integration (primary)
- Groq integration (fallback)
- Structured Pydantic-validated AI output
- Intent extraction: BOOK, RESCHEDULE, CANCEL, CHECK_AVAILABILITY, CLARIFY, GENERAL_QUESTION, EMERGENCY
- Emergency detection — interrupt flow, advise 1122 or nearest emergency department
- AI service calls scheduling service (Ebbad's) for all availability and mutation logic

#### Chat API layer
- `POST /api/chat` — calls AI service → scheduling service → returns pending action
- `GET /api/chat/history` — conversation history

#### Optional (post-P0)
- Retell AI voice interface calling the same backend services

### Rules
- Never re-implement availability or scheduling logic; call Ebbad's service functions.
- Never trust a patient ID from AI output; always use the authenticated session.
- Show success only after backend confirmation; do not optimistically update appointment state.

---

## Ebbad — Clinic Operations + Scheduling Platform

### Directory ownership
```
frontend/src/features/reception/
backend/app/api/
backend/app/core/
backend/app/models/
backend/app/schemas/
backend/app/services/appointments/
backend/app/tests/
```

### Deliverables

#### Authentication
- Login endpoint, JWT issuance, role enforcement
- `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`
- Protect all private routes by role

#### Database
- SQLAlchemy models for all tables
- Alembic migration setup
- Idempotent seed: 5 demo users, 3 doctors, 3 initial appointments

#### Doctor directory and schedules
- `GET /api/doctors` — doctor list with working days and hours
- `GET /api/doctors/{id}/availability` — real available slots (never fabricated)

#### Appointment and scheduling services
- Availability calculation from schedule rules and active bookings
- Booking, rescheduling, cancellation within transactions
- Double-booking prevention: partial unique index + transaction recheck
- Pending-action lifecycle: create, confirm, cancel, expire, deduplication guard
- Change-log entry on every mutation

#### Appointment API
- `GET /api/appointments/me`
- `POST /api/actions/{id}/confirm`
- `POST /api/actions/{id}/cancel`

#### Reception
- `GET /api/reception/appointments` with filters
- `GET /api/reception/history`
- `POST /api/reception/reset` (RECEPTION role only, transactional)
- Reception dashboard React UI

#### Deployment
- Dockerfile (FastAPI + compiled frontend)
- Vite proxy configuration for local dev
- `GET /health`

### Rules
- Scheduling engine lives in one place only: `backend/app/services/appointments/`.
- Availability is always calculated from real data; never hardcode or fabricate slots.
- Pending actions are single-use, expiring, and re-validated inside a transaction before commit.

---

## Shared Responsibilities

- Both must follow `docs/API_CONTRACT.md` — no unilateral payload changes.
- Both must use shared TypeScript types from `frontend/src/types/`.
- Both must use the design tokens and component patterns in `design.md`.
- Neither may commit `.env` files or real credentials.
- Each developer merges their completed feature work to `main` via pull request.

---

## P0 Acceptance Criteria (both owners)

See section 13 of `PRD.md` for the full acceptance test list. Neither developer's work is done
until P0 tests pass end-to-end against the deployed app.
