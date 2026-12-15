# Tabib AI — Design System & UI Implementation Guide

**Version:** 1.0  
**Product:** Tabib AI — ShifaCare Family Clinic  
**Purpose:** Shared visual and interaction contract for Laiba and Ebbad.

## 1. Source-of-truth design assets

The supplied Stitch archive (`stitch_tabib_ai_healthcare_platform.zip`) contains five screen implementations and one design-system document:

| Supplied screen | Intended route | Coverage |
|---|---|---|
| `login/code.html` | `/login` | Patient and reception sign-in |
| `patient_dashboard/code.html` | `/app` | Patient overview and upcoming appointment |
| `ai_chat_appointment_confirmation/code.html` | `/app/assistant` | Chat, reschedule confirmation, success, unavailable and expired states, voice-listening visual |
| `my_appointments/code.html` | `/app/appointments` | Patient appointment list |
| `reception_dashboard/code.html` | `/reception` | Reception operations and reset confirmation |
| `tabib_ai_design_system.md` | All routes | Tokens, typography, spacing, motion and content rules |

These are design source files, not a completed React application. Inspect and port their visual patterns into the existing React project. Do not simply embed the standalone HTML pages as separate production apps.

**Not present as complete supplied screens:** a cinematic public landing page, a complete Retell voice-call flow, a standalone doctor directory, and a dedicated change-history screen. Build these only as scoped extensions if time permits.

## 2. Product design direction

Tabib AI combines two deliberately different visual modes:

1. **Public landing page:** cinematic, dark, full-viewport video hero with restrained liquid-glass navigation, badge and calls to action. This is inspired by the user's Vibrant Wellness prompt, but all content and branding must remain Tabib AI / ShifaCare.
2. **Authenticated application:** calm, bright, highly legible healthcare SaaS. Use the supplied Stitch screens and design-system tokens. Avoid carrying the full-screen video or heavy glass effect into operational screens.

This distinction is intentional: the landing page creates visual impact; patient and reception workflows optimize clarity, trust and speed.

## 3. Brand and content

- Product: **Tabib AI**
- Clinic: **ShifaCare Family Clinic**
- Assistant: **Tabib AI Assistant**
- Primary tagline: **Healthcare appointments, intelligently managed.**
- Tone: calm, clear, human and reassuring.
- Use sentence case for headings, buttons and statuses.
- Never imply an appointment changed before the backend confirms it.
- Required confirmation note: **“Your appointment will only be updated after confirmation.”**

Do not use “Vibrant Wellness” as the product name or copy. That prompt is a visual reference only.

## 4. Color tokens

Use the supplied Stitch tokens as the authenticated-app source of truth:

| Token | Value | Usage |
|---|---|---|
| Primary | `#087F8C` | Primary actions, assistant identity |
| On primary | `#FFFFFF` | Text on primary |
| Primary container | `#E8F3F5` | Soft teal surfaces |
| Secondary | `#10B981` | Positive availability, accents |
| Dark navy | `#12263A` | Main text |
| Background | `#F7FAFC` | App canvas |
| Surface | `#FFFFFF` | Cards and panels |
| Surface container | `#E8F3F5` | Secondary surfaces |
| Muted text | `#718096` | Supporting copy |
| Border | `#E5ECF0` | Dividers and outlines |
| Success | `#16A34A` | Confirmed state |
| Warning | `#F59E0B` | Pending state |
| Error | `#DC2626` | Errors and destructive actions |

Do not invent a second teal palette. Keep semantic colors consistent.

### Cinematic hero-only treatment

- Full viewport (`100svh` preferred, with `100vh` fallback).
- Background video: the exact URL supplied in the product brief.
- `autoplay`, `muted`, `loop`, `playsInline`, `object-cover`.
- Add a dark gradient overlay for contrast.
- Liquid glass may be used on the hero navigation pill, mobile menu, badge and CTA.
- Keep text readable against the video; provide a poster/fallback image if video fails.
- The video must not be used behind login, patient dashboard, chat or reception screens.

Liquid-glass hero surfaces may use translucent white backgrounds, `backdrop-filter`, a subtle inset highlight and a masked gradient border. Respect reduced-motion preferences and provide a non-video fallback.

## 5. Typography

The supplied design system uses:
- **Manrope** for display and section headings.
- **Inter** for UI, controls, body copy, chat and tables.
- **JetBrains Mono** for appointment reference codes and timestamp-like data.

The separate hero reference requested Inter weights 300–700. For consistency, use Inter for the hero if desired, while keeping Manrope/Inter in the app. Do not load duplicate font families repeatedly; configure them once in the HTML head or CSS.

## 6. Layout and responsive rules

- Desktop reference: 1440px.
- Mobile reference: 390px.
- Desktop sidebar: 256px where the supplied screen uses a sidebar.
- Dashboard content: max width approximately 1152px.
- Conversational content: max width approximately 896px.
- Mobile: compact header, stacked cards, full-width controls and bottom navigation where appropriate.
- Spacing follows a 4px / 8px grid.
- Avoid fixed minimum heights that cause mobile overflow.
- Tables must become horizontally scrollable or transform into readable cards on small screens.

## 7. Shapes, elevation and motion

- Card radius: 16px.
- Inputs/buttons: 10–12px.
- Status badges and avatars: fully rounded.
- Use hairline borders and subtle ambient shadows.
- Do not use heavy glassmorphism on operational screens.
- State-change feedback: approximately 120ms.
- Surface entry: approximately 220ms with ease-out.
- Surface exit: approximately 150ms.
- Use restrained message entrance, loading dots, button feedback and modal transitions.
- Respect `prefers-reduced-motion`.

## 8. Screen specifications

### 8.1 Login — `/login`
- Use supplied Stitch login layout.
- Email and password inputs; show/hide password.
- Demo access helper text.
- No public signup, OTP or CAPTCHA for the hackathon MVP.
- Backend determines role; frontend must not trust a role selected by the user.

### 8.2 Patient dashboard — `/app`
- Greeting and patient identity.
- Clinic date.
- Upcoming, completed and pending-confirmation summaries.
- Upcoming appointment card.
- Clear entry point to Tabib AI Assistant.
- Do not invent counts; use API values.

### 8.3 AI assistant — `/app/assistant`
- Conversation header and assistant identity.
- Chat transcript and input.
- Suggested prompts.
- Real progress states such as “Checking clinic availability…”.
- Confirmation card embedded in the conversation.
- Unavailable-slot alternatives.
- Success, expiry and error states.
- Voice affordance only when voice integration is configured.

### 8.4 Appointment confirmation
- Current appointment and proposed appointment.
- Doctor, specialty, full date and time.
- Pending status.
- Confirm and keep-current/cancel controls.
- State clearly that the appointment changes only after confirmation.
- UI must render backend-provided pending action data; it must not fabricate availability.

### 8.5 My appointments — `/app/appointments`
- Upcoming, completed and cancelled appointments.
- Doctor, specialty, date, time and status.
- Reschedule/cancel actions create proposals; they do not immediately mutate records.
- Empty, loading and error states.

### 8.6 Reception — `/reception`
- Reception-only navigation.
- Appointment list and summary.
- Search and doctor/date/status filters.
- Change-history access.
- Reset demo data action with a destructive confirmation dialog.
- Reception sees data from the same database as patient screens.

### 8.7 Optional extensions
- Public cinematic landing page: `/`.
- Dedicated change history: `/reception/history`.
- Voice modal/panel: inside assistant screen.
- Doctor directory: only if the time budget allows.

## 9. Shared reusable components

Build once and reuse:
- `AppShell`, `PatientSidebar`, `ReceptionSidebar`, `MobileNavigation`
- `BrandMark`, `PageHeader`, `Button`, `IconButton`
- `StatusBadge`, `AppointmentCard`, `DoctorSummary`
- `ChatMessage`, `ChatComposer`, `TypingIndicator`
- `ConfirmationCard`, `AlternativeSlotList`, `SuccessNotice`
- `DataTable`, `FilterBar`, `EmptyState`, `ErrorState`
- `ConfirmDialog`, `VoiceAssistantPanel`

Use Lucide React consistently. Do not mix unrelated icon libraries.

## 10. Accessibility and interaction rules

- Semantic buttons and form labels.
- Keyboard-operable navigation, dialogs and controls.
- Visible focus states.
- Sufficient text contrast.
- Announce asynchronous status changes accessibly.
- Disable duplicate submissions while a request is pending.
- Confirm destructive reset.
- Do not use color alone to communicate appointment status.
- Support reduced motion.
- Never show a success state until the backend reports success.

## 11. Implementation notes

- Stitch HTML is a visual reference. Port it into React components and the existing Tailwind setup.
- Avoid the Tailwind CDN in production.
- Keep design tokens in one shared Tailwind/CSS configuration.
- Keep all screen routes inside one application and one design system.
- Use the same API response types across both developers.
- Use mock data only behind an explicit development/mock adapter; remove it from production flows.
