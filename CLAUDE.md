# CLAUDE.md — Tabib AI Repository Instructions

This file governs AI-assisted development in this repository.
Read it before writing any code, running any commands, or proposing any changes.

---

## Project

**Tabib AI** — AI-powered clinic appointment management for ShifaCare Family Clinic.
Built for Infinity Hack'26 by Laiba Sarwar and Ebbad Ur Rehman.

Full product specification: `PRD.md`
Design system: `design.md`
Architecture: `docs/ARCHITECTURE.md`
API contract: `docs/API_CONTRACT.md`
Feature ownership: `docs/IMPLEMENTATION_PLAN.md`

---

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS |
| Icons | Lucide React |
| Backend | FastAPI + Pydantic v2 + SQLAlchemy 2 |
| Migrations | Alembic |
| Database | Supabase PostgreSQL |
| Primary AI | OpenRouter |
| Fallback AI | Groq |
| Voice (optional) | Retell AI |
| Deployment | Docker (FastAPI serves compiled frontend) |

---

## Branch Workflow

| Branch | Purpose |
|--------|---------|
| `main` | Shared foundation and integration target |
| `laiba-branch` | Laiba's feature work |
| `ebbad-branch` | Ebbad's feature work |

- Each developer works on their own branch.
- Completed features are merged to `main` via pull request.
- Do not push directly to the other developer's branch without agreement.
- Do not force-push to `main`.

---

## Feature Ownership

**Laiba owns:**
- `frontend/src/features/patient/`
- `frontend/src/features/chat/`
- `frontend/src/features/appointments/`
- `backend/app/services/ai/`
- Patient-facing pages and routes

**Ebbad owns:**
- `frontend/src/features/reception/`
- `backend/app/api/`
- `backend/app/core/`
- `backend/app/models/`
- `backend/app/schemas/`
- `backend/app/services/appointments/`
- `backend/app/tests/`
- Deployment configuration

**Shared:** `frontend/src/components/`, `frontend/src/types/`, `frontend/src/hooks/`, `design.md`

---

## API Contract Rules

- `docs/API_CONTRACT.md` is the single source of truth for all request/response shapes.
- Shared TypeScript types live in `frontend/src/types/` and must stay in sync with the contract.
- Neither developer may change endpoint paths, request fields, or response fields without
  updating `docs/API_CONTRACT.md` and notifying the other developer.
- Backend Pydantic schemas must match the contract.
- Frontend types must match the contract.

---

## Design System Rules

- `design.md` is the single visual source of truth.
- Use design tokens for all colors, spacing and typography — no hardcoded hex values.
- Authenticated screens use the Stitch light-mode healthcare design (see `design-reference/`).
- The cinematic dark hero is for the public landing page only; do not apply it to operational screens.
- Shared UI components belong in `frontend/src/components/`.

---

## Scheduling Engine Rule

There is **exactly one** scheduling engine: `backend/app/services/appointments/`.
Laiba's AI service calls it. Laiba must not re-implement availability or booking logic.
If the shared service does not expose something needed, raise it with Ebbad — do not duplicate.

---

## Security Requirements

- Never commit `.env`, API keys, passwords, JWT secrets or any credentials to Git.
- `.env.example` is committed; real `.env` is not.
- AI provider keys are server-side only; they must never appear in frontend code or browser requests.
- Patient identity always comes from the verified JWT, never from the AI output or request body.
- Patients can only read and modify their own appointments.
- Reception-only endpoints must reject PATIENT tokens with 403.
- Retell webhook signatures must be verified before trusting any payload.

---

## Testing and Verification Rules

- P0 acceptance tests (see `PRD.md` section 13) must pass end-to-end against the deployed app.
- Do not claim a feature is working based only on unit tests or screen rendering.
- The demo seed must be idempotent — running it twice must not create duplicate records.
- Double-booking prevention must be enforced at the database level (partial unique index),
  not only in application code.

---

## Incomplete Features

If a feature is not fully implemented, mark it clearly in the README and demo.
Do not present incomplete functionality as working.

---

## Demo Configuration

- Reference clock: `2026-12-15T09:00:00+05:00` (configurable via `CLINIC_NOW` env var)
- Timezone: `Asia/Karachi`
- Demo password: `Demo123!` (documented; not a secret to protect)
- Seed data: 5 demo users, 3 doctors, 3 exact initial appointments (see `PRD.md` section 5)

---

## Git Commit and Authorship Policy

### Authorship

- All commits on `laiba-branch` must use the correctly configured Git identity of the developer working on that branch.
- Do not add Claude, Claude Code, Anthropic, or any AI tool as a commit author or co-author.
- Do not add `Co-authored-by: Claude` or similar AI attribution trailers to any commit message.
- Do not impersonate another human contributor.
- Do not rewrite existing commits or alter already-pushed commit authorship.

### Commit messages

Use Conventional Commits format:

```
type(scope): concise description
```

Examples:
- `feat(auth): implement patient login`
- `feat(patient): implement patient dashboard`
- `feat(chat): integrate OpenRouter`
- `feat(ai): add Groq fallback`
- `feat(appointments): implement confirmation UI`
- `fix(auth): handle session restoration`
- `refactor(ui): standardize shared components`
- `docs(api): update API contract`

Write meaningful, feature-specific messages. Do not use generic messages like "update files" or "fix things".

### Pre-commit checklist

Before every commit:

1. Run `git status` and review all changed files.
2. Run `git diff` and inspect the actual changes.
3. Stage only the files directly related to the completed feature.
4. Run relevant tests or TypeScript/lint checks.
5. Verify that no `.env` files, API keys, passwords, or secrets are staged.
6. Ask for the developer's explicit approval before committing.

### Branch and push rules

- Work on `laiba-branch` unless explicitly instructed otherwise.
- Never push directly to `main`.
- Never force-push to any branch.
- Never use destructive Git commands (`reset --hard`, `checkout --`, `clean -f`, `push --force`) without explicit developer approval.
- Push completed, approved commits to `origin laiba-branch`.
