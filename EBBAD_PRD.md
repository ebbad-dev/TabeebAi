# Ebbad Ur Rehman — Individual PRD & Implementation Ownership

**Role:** Clinic Operations + Scheduling Platform  
**Branch:** `backend-branch` (or another agreed feature branch)  
**Primary ownership:** Authoritative backend, scheduling and reception feature end-to-end  
**Shared product:** Tabib AI — ShifaCare Family Clinic

## 1. Mission

Own the clinic's operational foundation: authentication, doctors, schedules, availability, appointment persistence, confirmation transactions, double-booking protection and reception experience. You own the backend domain that guarantees appointment correctness and the reception UI that operates on the same data.

Laiba's AI conversation service must call your scheduling/appointment services. There must be exactly one source of truth for appointment availability and mutation.

## 2. Screens/features you own

### A. Reception login routing and authorization
- Implement backend login/session and role authorization.
- Ensure the reception account is recognized as `RECEPTION`.
- Frontend login form itself is implemented by Laiba using the shared auth API.
- Protect reception routes and APIs server-side.

### B. Reception dashboard UI
- Port the supplied Stitch reception dashboard into React.
- Appointment summary cards.
- All appointments table.
- Patient and doctor information.
- Date, doctor and status filters.
- Search where practical.
- Loading, empty and error states.
- Refresh/update after appointment mutations.
- Do not hardcode the seed appointments into production UI.

### C. Change history UI
- Build reception history view/section.
- Show patient, doctor, action, old/new appointment time, actor and timestamp.
- Use actual change-log API data.
- If time is limited, a table or timeline is sufficient.

### D. Reset demo data UI
- Add destructive reset action.
- Require explicit confirmation dialog.
- Call reception-only reset endpoint.
- Show success only after server success.
- Refresh dashboard after reset.

### E. Scheduling and appointment backend
- Create the canonical doctor and appointment domain models.
- Implement doctor schedule rules and slot calculation.
- Implement availability endpoint.
- Implement booking, rescheduling and cancellation service operations.
- Implement pending actions and confirmation execution.
- Enforce database-level active-slot uniqueness.
- Revalidate inside transactions.
- Handle concurrent booking conflicts.
- Record change logs.
- Ensure cancelled appointments no longer occupy a slot.

### F. Authentication and database foundation
- FastAPI application foundation.
- Supabase PostgreSQL connection.
- SQLAlchemy models and Alembic migrations.
- Password hashing.
- Secure session/cookie approach.
- Current-user and role dependencies.
- Idempotent seed script for exact demo accounts, doctors and appointments.
- CORS/CSRF configuration appropriate to the selected deployment topology.

### G. Deployment/infrastructure
- Dockerfile and production start command.
- Health endpoint.
- Environment variable validation.
- Railway deployment configuration.
- Supabase connection verification.
- Ensure frontend static build can be served by FastAPI if using a single-origin deployment.

## 3. Required clinic data

Clinic: ShifaCare Family Clinic  
Timezone: `Asia/Karachi`  
Reference clock: `2026-12-15T09:00:00+05:00`, configurable through `CLINIC_NOW`.

Doctors:

| Doctor | Specialty | Working days | Hours |
|---|---|---|---|
| Dr. Nadia Rehman | General Physician | Monday–Friday | 10:00–13:00 |
| Dr. Kashif Mir | Dentist | Monday, Wednesday, Friday | 15:00–18:00 |
| Dr. Amna Farooq | Paediatrician | Tuesday, Thursday | 11:00–14:00 |

All slots are 30 minutes. Weekends closed. Last slot begins 30 minutes before closing.

Demo users, password `Demo123!`:

- `reception@shifacare.example` — RECEPTION
- `bilal@shifacare.example` — PATIENT
- `usama@shifacare.example` — PATIENT
- `rabia@shifacare.example` — PATIENT
- `hira@shifacare.example` — PATIENT

Initial appointments:

- Bilal Hassan — Dr. Nadia Rehman — 17 Dec 2026, 11:00.
- Usama Tariq — Dr. Kashif Mir — 16 Dec 2026, 16:00.
- Rabia Anwar — Dr. Amna Farooq — 17 Dec 2026, 11:00.
- Hira Siddiqui — no appointment.

Seed must be idempotent.

## 4. Backend services you own

Suggested service boundaries:

```text
backend/app/
  api/
    auth.py
    doctors.py
    appointments.py
    actions.py
    reception.py
  models/
    user.py
    doctor.py
    appointment.py
    pending_action.py
    change_log.py
    conversation.py
    message.py
  schemas/
  services/
    auth_service.py
    scheduler.py
    appointment_service.py
    confirmation_service.py
    reception_service.py
    seed_service.py
  core/
    config.py
    security.py
  database.py
```

Laiba owns AI provider and chat orchestration files. Coordinate shared model migrations and conversation schema before either person changes them.

## 5. API contract you own

- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/doctors`
- `GET /api/doctors/{doctor_id}/availability`
- `GET /api/appointments/me`
- `POST /api/actions/{action_id}/confirm`
- `POST /api/actions/{action_id}/cancel`
- `GET /api/reception/appointments`
- `GET /api/reception/history`
- `POST /api/reception/reset`
- `GET /health`

Laiba owns:
- `POST /api/chat`
- `GET /api/chat/history`

Your service interface must be callable from Laiba's chat orchestrator without creating a circular import. Agree on function signatures and typed schemas early.

## 6. Critical scheduling rules

- Backend alone determines availability.
- Reject non-working days and out-of-hours requests.
- Reject past slots relative to clinic reference time.
- Enforce 30-minute slot alignment.
- Pending action does not reserve/commit a booking unless the product explicitly chooses a reservation policy; the MVP should recheck at confirmation.
- Confirm operation must revalidate availability inside transaction.
- One active appointment per doctor/start time.
- Handle simultaneous requests and database unique-constraint violations as a normal conflict response.
- Rescheduling must safely update the same appointment and log old/new values.
- Cancellation marks status `CANCELLED`; preserve record.
- Confirm/cancel pending action must be single-use and patient-owned.
- Reception reset must be atomic and reception-authorized.

## 7. Database integrity

Minimum tables:
- users
- doctors
- appointments
- conversations
- messages
- pending_actions
- change_logs

Use foreign keys, indexes, migrations and timezone-aware timestamps. Use a PostgreSQL partial unique index for booked doctor/start-time combinations or an equivalent database-enforced strategy. Do not rely on frontend checks or a preflight availability query alone.

## 8. Acceptance criteria

- All five exact demo accounts authenticate.
- Patient role cannot call reception endpoints.
- Reception role can view all appointments.
- Patient appointment endpoint only returns current patient's records.
- Doctor data and working hours match the PRD.
- Exact three seed appointments are present.
- Availability reflects current active appointments.
- Invalid date/time/working-day requests are rejected.
- Booking requires pending proposal and explicit confirmation.
- Rescheduling leaves old appointment untouched before confirmation.
- Confirmation rechecks slot within transaction.
- Concurrent booking cannot create duplicate active doctor/start-time rows.
- Cancellation requires confirmation and frees slot.
- Change history records old/new values and actor.
- Reset restores exactly three original appointments and clears demo operational state.
- Database persists across refresh and devices.
- Health endpoint and deployed application work.

## 9. Integration checkpoints with Laiba

1. Publish auth and current-user response schema first.
2. Publish doctor and availability response schema.
3. Publish pending-action schema before confirmation UI is completed.
4. Provide a callable scheduling service interface to Laiba's chat orchestrator.
5. Coordinate one shared migration/model owner; do not let both developers create conflicting copies of shared models.
6. Run the Bilal rescheduling scenario together.
7. Run Hira's double-booking scenario and verify reception synchronization.

## 10. Explicit non-responsibilities

- Do not implement a second AI provider abstraction.
- Do not build patient chat UI.
- Do not place appointment business rules in React.
- Do not let the LLM query SQL directly.
- Do not claim Retell is integrated unless secure identity/session and confirmation flow have been verified.
- Do not commit secrets or real `.env` files.

## 11. Definition of done

The authoritative clinic backend and reception dashboard work end-to-end against the same PostgreSQL database. The patient experience can call your APIs/services without duplicating scheduling logic. The P0 concurrency, ownership, confirmation, reset and reception tests pass.
