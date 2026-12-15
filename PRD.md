# Tabib AI — Product Requirements Document (Complete)

**Version:** 1.0  
**Product:** Tabib AI  
**Clinic:** ShifaCare Family Clinic  
**Competition build target:** Hackathon MVP  
**Team:** Laiba Sarwar and Ebbad Ur Rehman  
**Primary objective:** Deliver a reliable end-to-end clinic appointment platform with conversational booking and reception synchronization.

## 1. Executive summary

Tabib AI is an AI-powered clinic booking and reception platform. Patients use natural-language chat to check doctor availability, book appointments, reschedule existing appointments and request cancellations. The backend validates every operation against clinic schedules and persisted appointments. The patient explicitly confirms each proposed mutation. Reception staff view the same appointment data and can inspect changes and reset the demonstration dataset.

**Product rule:** AI interprets; backend validates; database enforces; patient confirms; reception sees the committed result.

This is a focused clinic-booking MVP, not a hospital-management system.

## 2. Goals

1. Complete the required patient-to-reception appointment workflow.
2. Use real PostgreSQL data for availability and appointment state.
3. Prevent double booking at database level.
4. Require explicit confirmation before booking, rescheduling or cancellation.
5. Protect patient information through authenticated ownership checks.
6. Provide reception visibility and a controlled demo reset.
7. Deliver a public, testable deployment.
8. Add Roman Urdu and voice only after the mandatory workflow is reliable.

## 3. Non-goals

Out of scope for the MVP: payments, insurance, prescriptions, diagnosis, medical records, pharmacy, multi-clinic SaaS, public registration, OTP/email verification, WhatsApp/SMS, outbound reminders, advanced analytics and complex calendar scheduling.

## 4. Users and roles

### Patient
Can log in, view only their own appointments, chat with Tabib AI, check availability, propose appointment changes and confirm/cancel their own pending actions.

### Reception
Can log in, view all appointments, filter/search them, inspect appointment change history and reset demonstration data.

The backend session is authoritative. A client-supplied patient ID or AI-generated identity is never authorization.

## 5. Demo clinic configuration

Clinic: ShifaCare Family Clinic  
Timezone: `Asia/Karachi`  
Competition reference clock: `2026-12-15T09:00:00+05:00`  
Make the clock configurable using `CLINIC_NOW`; do not scatter fixed dates throughout code.

### Doctors

| Doctor | Specialty | Working days | Hours |
|---|---|---|---|
| Dr. Nadia Rehman | General Physician | Monday–Friday | 10:00–13:00 |
| Dr. Kashif Mir | Dentist | Monday, Wednesday, Friday | 15:00–18:00 |
| Dr. Amna Farooq | Paediatrician | Tuesday, Thursday | 11:00–14:00 |

Rules:
- Saturday and Sunday are closed.
- Appointment duration is 30 minutes.
- Valid starts align to 30-minute boundaries.
- Last slot starts 30 minutes before closing.
- Reject past slots relative to configured clinic clock.
- Reject dates when a doctor is not working.
- Availability is calculated from schedule and active appointments, never invented by an LLM.

### Required demo accounts

Password for all accounts: `Demo123!`

| User | Email | Role |
|---|---|---|
| Reception | `reception@shifacare.example` | RECEPTION |
| Bilal Hassan | `bilal@shifacare.example` | PATIENT |
| Usama Tariq | `usama@shifacare.example` | PATIENT |
| Rabia Anwar | `rabia@shifacare.example` | PATIENT |
| Hira Siddiqui | `hira@shifacare.example` | PATIENT |

### Exact initial appointments

| Patient | Doctor | Date | Time | Status |
|---|---|---|---|---|
| Bilal Hassan | Dr. Nadia Rehman | 17 Dec 2026 | 11:00 | BOOKED |
| Usama Tariq | Dr. Kashif Mir | 16 Dec 2026 | 16:00 | BOOKED |
| Rabia Anwar | Dr. Amna Farooq | 17 Dec 2026 | 11:00 | BOOKED |

Hira starts with no appointment. Seed must be idempotent and must not duplicate records on repeat runs.

### Relative dates

Using the configured reference clock:
- Today: Tuesday, 15 December 2026.
- Tomorrow / “kal”: Wednesday, 16 December 2026.
- Day after tomorrow / “parson”: Thursday, 17 December 2026.
- Friday: 18 December 2026.
- Saturday: 19 December 2026.
- Next Monday: 21 December 2026.
- Next Tuesday: 22 December 2026.

Always display full readable dates and local times.

## 6. Main screens and routes

| Screen | Route | Priority | Purpose |
|---|---|---|---|
| Public landing page | `/` | P1 | Cinematic product introduction and login CTA |
| Login | `/login` | P0 | Patient/reception sign-in |
| Patient dashboard | `/app` | P0 | Patient summary and upcoming appointments |
| AI assistant | `/app/assistant` | P0 | Conversational booking workflow |
| My appointments | `/app/appointments` | P0 | Patient appointment list and actions |
| Reception dashboard | `/reception` | P0 | All clinic appointments and filters |
| Reception history | `/reception/history` | P1 | Appointment change audit trail |
| Voice assistant panel | Within assistant | P1 | Optional Retell voice experience |

The supplied Stitch archive includes login, patient dashboard, AI chat/confirmation, my appointments and reception dashboard. The landing page, dedicated history screen and full voice flow are extensions, not supplied completed screens.

## 7. Functional requirements

### FR-01 Authentication
- Login using the five exact demo accounts.
- Hash passwords.
- Persist authenticated session across refresh.
- Logout.
- Backend-enforced PATIENT/RECEPTION roles.
- Protect all private APIs.
- No public signup or OTP in the MVP.

### FR-02 Patient dashboard
- Show authenticated patient identity and clinic date.
- Show upcoming/completed/pending summaries using API data.
- Show upcoming appointment details.
- Link to assistant and appointment list.
- Include loading, empty and error states.

### FR-03 Doctor directory and schedules
- Return the three configured doctors and specialties.
- Return working days/hours.
- Availability endpoint returns actual free 30-minute slots.
- No fabricated ratings, credentials or availability.

### FR-04 Natural-language assistant
Supported intents:
- `BOOK`
- `RESCHEDULE`
- `CANCEL`
- `CHECK_AVAILABILITY`
- `CLARIFY`
- `GENERAL_QUESTION`
- `EMERGENCY`

Examples:
- “Book me with the dentist on Wednesday at 4.”
- “Move my appointment to Friday at the same time.”
- “Cancel my upcoming appointment.”
- “Is Dr. Amna available on Thursday?”
- “Parson busy hoon, Friday kar do.”
- “Yes, confirm.”
- “No, leave it.”

AI output must be structured and Pydantic-validated. AI does not directly execute SQL or decide authorization/availability.

### FR-05 Booking
1. Identify doctor and requested slot.
2. Resolve date/time using clinic timezone and configured reference clock.
3. Validate working day, hours, slot alignment and past-time rules.
4. Query real availability.
5. Create a persisted pending action.
6. Display proposal to patient.
7. Require explicit confirmation.
8. Revalidate within a database transaction.
9. Commit appointment or return a conflict and genuine alternatives.

### FR-06 Rescheduling
- Retrieve the patient's existing appointment from authenticated identity.
- Preserve doctor and time when the user says “same time” or does not request a change.
- Validate target slot.
- Create pending proposal containing old/new appointment details.
- Do not modify the existing appointment before confirmation.
- On confirmation, update transactionally and record change history.
- Release old slot.

### FR-07 Cancellation
- Identify the correct patient-owned appointment.
- Create pending cancellation proposal.
- Require explicit confirmation.
- Mark appointment `CANCELLED`; retain historical record.
- Record change history.

### FR-08 Pending confirmation
Persist pending actions with:
- ID, patient ID, optional appointment ID.
- Action type.
- Proposed payload and old values where relevant.
- Status: `PENDING`, `CONFIRMED`, `CANCELLED`, `EXPIRED`.
- Expiry and confirmation timestamps.

Actions must be patient-owned, single-use, expiring and revalidated. Ambiguous replies must trigger clarification. Duplicate confirmation must not duplicate or repeat a mutation.

### FR-09 Double-booking protection
PostgreSQL is authoritative. Enforce one active booking per doctor/start time using a partial unique index or an equivalent robust database constraint. Recheck inside a transaction. Handle concurrent requests with a conflict response and actual alternative slots.

### FR-10 Reception dashboard
- View all appointments and patient/doctor details.
- Filter by date, doctor and status.
- Search where practical.
- Display booking status.
- Provide access to change history.
- Provide reset action with explicit confirmation.

### FR-11 Change history
Record appointment ID, patient, doctor, action, old/new start time, actor and timestamp. Reception can inspect history. This is a high-value bonus, but should not delay P0 workflows.

### FR-12 Demo reset
Reception-only transactional endpoint:
- Remove demo appointments, conversations, messages, pending actions and demo change logs.
- Restore exactly the three seed appointments.
- Preserve demo users and doctors.
- Require explicit UI confirmation.
- Never expose reset to patient accounts.

### FR-13 Safety and privacy
- Patient can only view/change their own appointments.
- Reception can access authorized clinic-wide data.
- Do not send all patients' records into an AI prompt.
- Emergency phrase such as severe chest pain/difficulty breathing must interrupt booking and advise calling 1122 or going to the nearest emergency department. No diagnosis or medication advice.
- Do not present ordinary booking as a substitute for emergency care.

### FR-14 Failure handling
Handle AI provider timeout/rate limit/invalid output, database errors, invalid date/time, closed clinic, doctor non-working day, unavailable slot, expired action, invalid session and duplicate submission. Preserve user input and do not show success without backend confirmation.

## 8. AI and voice integrations

### AI providers
- OpenRouter primary.
- Groq fallback.
- Server-side provider keys only.
- Provider abstraction isolates business logic.
- Use bounded timeout and clear fallback behavior.
- If both providers fail, show graceful error and keep appointment state unchanged.
- Prefer deterministic code for date resolution, emergency detection, ownership and scheduling validation.

### Retell AI — optional
- Use only after P0 workflow works.
- Voice must call the same backend services as chat.
- Verify Retell webhook signatures and session identity.
- Never trust a patient ID from model transcript.
- Voice booking still requires explicit confirmation.
- Do not claim voice is implemented unless tested end-to-end.

## 9. Data model

Minimum tables:
- `users`
- `doctors`
- `appointments`
- `conversations`
- `messages`
- `pending_actions`
- `change_logs`

Use UUID primary keys, foreign keys, indexes, timezone-aware timestamps and migrations. Appointment `start_at` should be stored consistently (UTC recommended) and displayed in `Asia/Karachi`.

## 10. API contract

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Current user |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/doctors` | Doctor list |
| GET | `/api/doctors/{doctor_id}/availability?date=YYYY-MM-DD` | Available slots |
| GET | `/api/appointments/me` | Patient's own appointments |
| POST | `/api/chat` | Send patient message and get assistant response |
| GET | `/api/chat/history` | Conversation history |
| POST | `/api/actions/{action_id}/confirm` | Confirm pending action |
| POST | `/api/actions/{action_id}/cancel` | Reject pending action |
| GET | `/api/reception/appointments` | Reception appointment list |
| GET | `/api/reception/history` | Change history |
| POST | `/api/reception/reset` | Reset demo data |
| GET | `/health` | Health check |

The canonical request/response schemas must be maintained in `docs/API_CONTRACT.md` and shared TypeScript types. Do not allow developers to independently invent incompatible payloads.

## 11. Design requirements

Use `design.md` as the single source of truth. Important distinction:
- Public hero: cinematic full-screen video, dark overlay, restrained liquid glass.
- Authenticated product: supplied Stitch light-mode healthcare SaaS design.
- Do not put the video background behind operational screens.
- Keep exact clinic and product wording.
- Reuse shared components and tokens.
- Ensure responsive desktop/mobile layouts and accessible contrast.

## 12. Technical architecture

Recommended:
- Frontend: React + TypeScript + Vite + Tailwind CSS + Lucide React.
- Backend: FastAPI + Pydantic v2 + SQLAlchemy 2.
- Database: Supabase PostgreSQL.
- Migrations: Alembic.
- AI: OpenRouter primary, Groq fallback.
- Optional voice: Retell AI.
- Deployment: Dockerized FastAPI serving compiled frontend, with Supabase as external PostgreSQL.

Use a modular monolith, not microservices. Frontend calls relative `/api` routes in production. Secrets remain in host environment variables. Add `.env.example`, never commit real `.env`.

## 13. Acceptance tests

1. All five exact demo logins work.
2. Exact three initial appointments exist after seed.
3. Bilal asks to move Thursday 17 Dec 11:00 to Friday 18 Dec same time; system proposes only after checking actual availability.
4. Appointment remains unchanged until Bilal confirms.
5. Reception sees updated Friday booking after confirmation.
6. Old Thursday slot becomes free.
7. Hira attempts Friday 11:00 if occupied; system prevents double booking and offers genuine alternatives.
8. Saturday booking is rejected as clinic closed.
9. Dentist Tuesday request is rejected with valid alternatives.
10. Cancellation requires confirmation.
11. Duplicate confirmation is safe.
12. Expired pending action cannot execute.
13. Patient cannot access another patient's appointment.
14. Reception reset restores exactly the three initial records.
15. Emergency message interrupts appointment flow.
16. AI outage does not corrupt appointment data.
17. Data persists after refresh and across devices.
18. Public deployment works in an incognito browser.

## 14. Priorities

**P0 — Must ship:** login, exact seed data, schedules, availability, booking/reschedule/cancel, explicit confirmation, double-booking prevention, patient dashboard/chat, reception dashboard, reset, privacy, deployment.

**P1 — Strong additions:** change history, Roman Urdu coverage, cinematic landing page, Retell voice, extra visual polish.

If time is short, cut optional voice and decorative animation before cutting scheduling correctness or confirmation safety.

## 15. Definition of done

The product is done when the P0 acceptance tests pass against the deployed app, not merely when screens render. All demo credentials, clinic configuration, live URL, repository and demo video must be verified. Any incomplete feature must be marked as incomplete in the README and demo.
