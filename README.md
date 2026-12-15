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
├── frontend/               # React + TypeScript + Vite (planned)
│   ├── src/
│   │   ├── components/     # UI components (planned)
│   │   ├── pages/          # Route-level pages (planned)
│   │   └── hooks/          # Custom React hooks (planned)
├── backend/                # FastAPI application (planned)
│   ├── app/
│   │   ├── routers/        # API route handlers (planned)
│   │   ├── models/         # Database models (planned)
│   │   └── services/       # Business logic (planned)
├── .env.example            # Environment variable template
├── .gitignore
└── README.md
```

---

## Development Status

| Feature                        | Status      |
|-------------------------------|-------------|
| Project scaffolding            | In Progress |
| AI appointment booking         | Planned     |
| Doctor availability API        | Planned     |
| Patient confirmation workflow  | Planned     |
| Reception dashboard            | Planned     |
| Appointment history            | Planned     |
| Double-booking prevention      | Planned     |
| Voice assistant (Retell AI)    | Planned     |

---

## Setup

> Setup instructions will be added once the initial application scaffolding is complete.

Environment variables will follow the structure defined in `.env.example`.

---

## Team

Built for Infinity Hack'26 by the Tabib AI team.
