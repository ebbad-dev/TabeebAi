# Laiba Sarwar — Individual PRD & Implementation Ownership

**Role:** Patient Experience + Conversational AI  
**Branch:** `laiba-branch`  
**Primary ownership:** Patient-facing UI and the AI conversation feature end-to-end  
**Shared product:** Tabib AI — ShifaCare Family Clinic

## 1. Mission

Own the patient experience from the moment a patient enters the application through asking Tabib AI for help and receiving a clear, safe appointment proposal. You own the patient-facing screens and the conversational AI backend. The scheduling/transaction engine is owned by Ebbad and must be consumed through the agreed service/API contract.

You are not responsible for creating a second scheduling engine. Your chat orchestration calls Ebbad's authoritative scheduling services.

## 2. Screens you own

### A. Patient login UI
- Implement the supplied Stitch login design in React.
- Email/password fields, show/hide password, validation and loading/error states.
- Call the shared authentication endpoint.
- Route patient users to `/app`.
- If reception user logs in, route to `/reception` based on the authenticated response.
- Do not trust a role chosen in the browser.

### B. Patient dashboard
- Implement the supplied Stitch patient dashboard.
- Greeting, patient identity and clinic date.
- Upcoming/completed/pending summaries from backend.
- Upcoming appointment card.
- Entry points to assistant and appointments.
- Loading, empty and failure states.

### C. AI assistant and conversation UI
- Implement the supplied Stitch chat design.
- Transcript, user/assistant message components, composer and suggested prompts.
- Progress states such as “Checking clinic availability…”.
- Preserve conversation ID and history.
- Disable duplicate sends while a request is pending.
- Show provider failure gracefully without losing the user's message.

### D. Confirmation and alternatives UI
- Implement the supplied current/proposed appointment card.
- Render only backend-provided pending action IDs and details.
- Confirm and cancel/reject actions call Ebbad's confirmation endpoints.
- Show unavailable-slot alternatives returned by backend.
- Selecting an alternative creates/updates a proposal; it is not yet booked.
- Show success only after backend confirmation.
- Handle expired pending action and conflict response.

### E. My appointments UI
- Implement supplied Stitch appointments screen.
- Upcoming/completed/cancelled grouping.
- Reschedule/cancel actions start the assistant or create a backend proposal.
- Never mutate appointment state optimistically before server success.

### F. Optional voice interface
- Own the patient-facing voice panel/modal and UI states.
- Only wire it to Retell when Ebbad has provided a secure session/token flow.
- Do not expose Retell secret keys in frontend.
- If the voice backend is not ready, leave the control hidden or clearly marked unavailable.

## 3. Backend features you own

### A. AI provider abstraction
- OpenRouter primary.
- Groq fallback.
- Server-side keys from environment.
- Timeouts and provider error handling.
- Validate model output with Pydantic.
- Keep provider-specific code behind a small interface.

### B. Conversation orchestration
- `POST /api/chat`.
- `GET /api/chat/history`.
- Persist conversation and messages, or coordinate with Ebbad on shared conversation tables.
- Use authenticated patient identity from backend session.
- Classify intents: BOOK, RESCHEDULE, CANCEL, CHECK_AVAILABILITY, CLARIFY, GENERAL_QUESTION, EMERGENCY.
- Maintain conversation context for follow-up messages.
- Ask clarification for ambiguous doctor/date/time/appointment references.
- Resolve no identity or permission from LLM output.

### C. Tool/service orchestration
- Convert validated AI intent into a call to Ebbad's scheduling/appointment service.
- Never write appointment SQL directly from the AI service.
- Never trust AI availability claims.
- Return structured chat response with message, status, conversation ID and pending action details.
- Support statuses such as `message`, `confirmation_required`, `slot_unavailable`, `clarification_required`, `emergency`, `completed` and `error`.

### D. Date and language handling
- Support English and common Roman Urdu expressions required by the demo.
- Use configured clinic clock/timezone.
- Coordinate deterministic date resolution with the shared backend domain service; do not let the LLM silently reinterpret the reference clock.
- Always show full dates in responses.

### E. Safety
- Emergency intent interrupts booking and gives the configured emergency guidance.
- No diagnosis or medication recommendations.
- Do not include other patients' data in prompts.
- Do not log API keys or unnecessary patient data.

## 4. Files and directories owned

Suggested ownership:

```text
frontend/src/
  features/patient/
  features/chat/
  features/appointments/
  components/chat/
  components/confirmation/
  pages/LoginPage.tsx
  pages/PatientDashboardPage.tsx
  pages/AssistantPage.tsx
  pages/MyAppointmentsPage.tsx

backend/app/
  api/chat.py
  schemas/chat.py
  services/ai/
    provider.py
    openrouter.py
    groq.py
  services/conversation_service.py
  services/chat_orchestrator.py
```

Coordinate before editing shared auth, database models, router registration, shared API types or global CSS. Ebbad owns core appointment domain services and database migrations unless both explicitly agree otherwise.

## 5. API contract you consume/produce

Consume:
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/appointments/me`
- `GET /api/doctors`
- `GET /api/doctors/{id}/availability`
- `POST /api/actions/{id}/confirm`
- `POST /api/actions/{id}/cancel`

Own:
- `POST /api/chat`
- `GET /api/chat/history`

The chat endpoint must call the shared scheduling service. Document exact request/response schemas in `docs/API_CONTRACT.md` before frontend and backend work diverge.

## 6. Acceptance criteria

- Patient can log in and sees patient dashboard.
- Patient sees only their own appointment list.
- Chat accepts natural-language requests.
- Follow-up “same time” uses existing appointment context correctly.
- AI response is validated and malformed output is handled.
- Actual availability comes from Ebbad's scheduler.
- A proposal is shown as pending, not booked.
- Confirm/cancel controls call real endpoints.
- UI shows success only after transaction success.
- Unavailable slots show genuine backend alternatives.
- Chat history survives refresh.
- Roman Urdu examples work for the agreed demo phrases.
- Provider outage leaves appointment state unchanged.
- Emergency wording interrupts booking.
- Patient cannot obtain another patient's data through prompt injection.

## 7. Dependencies and integration checkpoints

1. **By foundation phase:** Ebbad provides auth response, current-user endpoint and initial API contract.
2. **Before chat integration:** Ebbad provides doctor/availability schema and scheduling service interface.
3. **Before confirmation UI integration:** Ebbad provides pending action schema and confirm/cancel endpoints.
4. **Before final test:** both run the Bilal rescheduling scenario together.

Do not block on completed backend endpoints: use typed mock adapters locally, but clearly isolate them and replace with real API calls as soon as the contract is available.

## 8. Explicit non-responsibilities

- Do not create the database schema independently.
- Do not implement a second availability calculator.
- Do not bypass confirmation.
- Do not write appointment records directly from AI code.
- Do not own reception dashboard.
- Do not provision production secrets or deploy without coordinating with Ebbad.

## 9. Definition of done

Your patient-facing screens and chat backend work end-to-end against the shared real API; all patient-specific authorization comes from backend session; all appointment changes go through Ebbad's transactional service; all relevant patient acceptance tests pass.
