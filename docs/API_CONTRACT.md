# Tabib AI — API Contract

> **Status:** Initial shared contract — pending review and sign-off by both Laiba and Ebbad.
>
> Neither developer may unilaterally change request/response shapes. All changes require agreement
> and must be reflected here and in the shared TypeScript types under `frontend/src/types/`.

---

## Conventions

- Base path: `/api`
- Content-Type: `application/json` on all requests and responses
- Authentication: `Authorization: Bearer <token>` on all protected endpoints
- Timestamps: ISO 8601 with timezone offset, e.g. `2026-12-15T11:00:00+05:00`
- UUIDs: all IDs are UUID v4 strings

---

## HTTP Status Codes

| Code | Meaning |
|------|---------|
| 200  | Success |
| 201  | Created |
| 400  | Validation error / bad request |
| 401  | Not authenticated |
| 403  | Authenticated but not authorized |
| 404  | Resource not found |
| 409  | Conflict (e.g. double-booking) |
| 422  | Unprocessable entity (request schema error) |
| 500  | Internal server error |
| 503  | AI provider unavailable |

---

## Standard Error Response

```json
{
  "detail": "Human-readable error message",
  "code": "MACHINE_READABLE_CODE"
}
```

---

## Authentication

### POST /api/auth/login

Authenticate a demo user.

**Request**
```json
{
  "email": "bilal@shifacare.example",
  "password": "Demo123!"
}
```

**Response 200**
```json
{
  "access_token": "<jwt>",
  "token_type": "bearer",
  "user": {
    "id": "uuid",
    "email": "bilal@shifacare.example",
    "name": "Bilal Hassan",
    "role": "PATIENT"
  }
}
```

**Errors:** 401 invalid credentials.

---

### GET /api/auth/me

Return the authenticated user. Requires `Authorization` header.

**Response 200**
```json
{
  "id": "uuid",
  "email": "bilal@shifacare.example",
  "name": "Bilal Hassan",
  "role": "PATIENT"
}
```

**Errors:** 401 missing/invalid token.

---

### POST /api/auth/logout

Invalidate the current session token.

**Response 200**
```json
{ "message": "Logged out successfully" }
```

---

## Doctors

### GET /api/doctors

Return all configured clinic doctors. Public or authenticated.

**Response 200**
```json
[
  {
    "id": "uuid",
    "name": "Dr. Nadia Rehman",
    "specialty": "General Physician",
    "working_days": ["monday", "tuesday", "wednesday", "thursday", "friday"],
    "hours_start": "10:00",
    "hours_end": "13:00"
  }
]
```

---

### GET /api/doctors/{doctor_id}/availability?date=YYYY-MM-DD

Return available 30-minute slots for a doctor on a given date. Availability is calculated
from schedule rules and active appointments — never invented.

**Response 200**
```json
{
  "doctor_id": "uuid",
  "date": "2026-12-16",
  "available_slots": [
    "2026-12-16T10:00:00+05:00",
    "2026-12-16T10:30:00+05:00"
  ]
}
```

**Errors:** 404 doctor not found, 400 date in invalid format or clinic closed on that day.

---

## Patient

### GET /api/appointments/me

Return the authenticated patient's own appointments only. Role: PATIENT.

**Response 200**
```json
[
  {
    "id": "uuid",
    "doctor": {
      "id": "uuid",
      "name": "Dr. Nadia Rehman",
      "specialty": "General Physician"
    },
    "start_at": "2026-12-17T11:00:00+05:00",
    "end_at": "2026-12-17T11:30:00+05:00",
    "status": "BOOKED"
  }
]
```

**Status values:** `BOOKED`, `CANCELLED`, `COMPLETED`

---

## AI Chat

### POST /api/chat

Send a patient message; receive a structured assistant response. Role: PATIENT.

**Request**
```json
{
  "conversation_id": "uuid-or-null",
  "message": "Book me with the dentist on Wednesday at 4"
}
```

**Response 200**
```json
{
  "conversation_id": "uuid",
  "assistant_message": "I found an available slot with Dr. Kashif Mir on Wednesday 16 December at 16:00. Shall I book it?",
  "intent": "BOOK",
  "pending_action": {
    "id": "uuid",
    "type": "BOOK",
    "proposed": {
      "doctor": { "id": "uuid", "name": "Dr. Kashif Mir" },
      "start_at": "2026-12-16T16:00:00+05:00",
      "end_at": "2026-12-16T16:30:00+05:00"
    },
    "expires_at": "2026-12-15T09:10:00+05:00"
  },
  "alternatives": []
}
```

`pending_action` is `null` when no mutation is proposed.
`alternatives` is populated when the requested slot is unavailable.

**Errors:** 503 when both AI providers are unavailable (appointment state must remain unchanged).

---

### GET /api/chat/history?conversation_id={uuid}

Return message history for the authenticated patient's conversation. Role: PATIENT.

**Response 200**
```json
{
  "conversation_id": "uuid",
  "messages": [
    {
      "id": "uuid",
      "role": "user",
      "content": "Book me with the dentist on Wednesday at 4",
      "created_at": "2026-12-15T09:00:30+05:00"
    },
    {
      "id": "uuid",
      "role": "assistant",
      "content": "I found an available slot ...",
      "created_at": "2026-12-15T09:00:31+05:00"
    }
  ]
}
```

---

## Pending Actions

### POST /api/actions/{action_id}/confirm

Confirm a pending booking, reschedule or cancellation. Role: PATIENT (owns the action).

**Response 200 — booking or reschedule confirmed**
```json
{
  "status": "CONFIRMED",
  "appointment": {
    "id": "uuid",
    "doctor": { "id": "uuid", "name": "Dr. Kashif Mir" },
    "start_at": "2026-12-16T16:00:00+05:00",
    "end_at": "2026-12-16T16:30:00+05:00",
    "status": "BOOKED"
  }
}
```

**Response 200 — cancellation confirmed**
```json
{
  "status": "CONFIRMED",
  "appointment": null
}
```

**Errors:**
- 404 action not found
- 403 not the owner
- 409 slot no longer available (include `alternatives` array)
- 410 action expired
- 422 action already used

---

### POST /api/actions/{action_id}/cancel

Reject / dismiss a pending action without executing it. Role: PATIENT (owns the action).

**Response 200**
```json
{ "status": "CANCELLED" }
```

---

## Reception

All reception endpoints require `role: RECEPTION`.

### GET /api/reception/appointments

Return all clinic appointments.

**Query params (all optional):** `date=YYYY-MM-DD`, `doctor_id=uuid`, `status=BOOKED|CANCELLED|COMPLETED`

**Response 200**
```json
[
  {
    "id": "uuid",
    "patient": { "id": "uuid", "name": "Bilal Hassan", "email": "bilal@shifacare.example" },
    "doctor": { "id": "uuid", "name": "Dr. Nadia Rehman", "specialty": "General Physician" },
    "start_at": "2026-12-17T11:00:00+05:00",
    "end_at": "2026-12-17T11:30:00+05:00",
    "status": "BOOKED"
  }
]
```

---

### GET /api/reception/history

Return appointment change log entries. Role: RECEPTION.

**Response 200**
```json
[
  {
    "id": "uuid",
    "appointment_id": "uuid",
    "patient": { "id": "uuid", "name": "Bilal Hassan" },
    "doctor": { "id": "uuid", "name": "Dr. Nadia Rehman" },
    "action": "RESCHEDULE",
    "old_start_at": "2026-12-17T11:00:00+05:00",
    "new_start_at": "2026-12-18T11:00:00+05:00",
    "actor_id": "uuid",
    "created_at": "2026-12-15T09:05:00+05:00"
  }
]
```

**Action values:** `BOOK`, `RESCHEDULE`, `CANCEL`

---

### POST /api/reception/reset

Reset demo data to its exact initial state. Role: RECEPTION only.
Requires explicit UI confirmation before the client calls this endpoint.

**Response 200**
```json
{
  "message": "Demo data reset successfully",
  "appointments_restored": 3
}
```

**Errors:** 403 if called by a PATIENT role.

---

## Health Check

### GET /health

No authentication required.

**Response 200**
```json
{ "status": "ok" }
```
