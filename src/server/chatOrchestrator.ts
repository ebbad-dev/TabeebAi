import { asc, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { conversations, messages } from '../db/schema.ts';
import {
  CLINIC_DOCTORS,
  CONFIRMATION_NOTICE,
  EMERGENCY_MESSAGE,
  detectEmergency,
  detectPrivacyProbe,
  formatFullDateFromIso,
  formatTime12h,
  matchDoctorByHint,
  parseTimePhrase,
  resolveDatePhrase,
  toKarachiParts,
} from '../shared/clinic.ts';
import type {
  AlternativeSlotDTO,
  ChatMessageDTO,
  ChatResponseDTO,
  ChatResponseStatus,
  DoctorDTO,
  PendingActionDTO,
  UserDTO,
} from '../shared/types.ts';
import { AiProviderUnavailableError, extractIntentWithResilience } from './aiProvider.ts';
import { getClinicNowIso } from './config.ts';
import {
  confirmPendingAction,
  createBookingProposal,
  createCancellationProposal,
  createRescheduleProposal,
  getActivePendingActionForPatient,
  getDoctorAvailability,
  getNearestAlternativesForDoctor,
  getPatientAppointments,
  listDoctors,
  rejectPendingAction,
  type ProposalResult,
} from './schedulingService.ts';

function toChatMessageDto(row: typeof messages.$inferSelect): ChatMessageDTO {
  const meta = (row.metadata ?? {}) as {
    pendingAction?: PendingActionDTO | null;
    alternatives?: AlternativeSlotDTO[] | null;
  };
  return {
    id: row.id,
    conversationId: row.conversationId,
    role: row.role as 'user' | 'assistant' | 'system',
    content: row.content,
    statusTag: (row.statusTag as ChatResponseStatus | null) ?? null,
    pendingAction: meta.pendingAction ?? null,
    alternatives: meta.alternatives ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getOrCreatePatientConversation(patientId: string) {
  const existing = await db
    .select()
    .from(conversations)
    .where(eq(conversations.patientId, patientId))
    .orderBy(desc(conversations.updatedAt))
    .limit(1);

  if (existing.length > 0) {
    return existing[0];
  }

  const [created] = await db
    .insert(conversations)
    .values({
      patientId,
      title: 'Tabib AI Consultation',
    })
    .returning();

  return created;
}

export async function getPatientChatHistory(patientId: string): Promise<{
  conversationId: string;
  messages: ChatMessageDTO[];
  activePendingAction: PendingActionDTO | null;
}> {
  const conv = await getOrCreatePatientConversation(patientId);
  const rows = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conv.id))
    .orderBy(asc(messages.createdAt));

  const activePendingAction = await getActivePendingActionForPatient(patientId);

  const mapped = rows.map((r) => {
    const dto = toChatMessageDto(r);
    if (dto.pendingAction && activePendingAction && dto.pendingAction.id === activePendingAction.id) {
      dto.pendingAction = activePendingAction;
    } else if (dto.pendingAction && (!activePendingAction || dto.pendingAction.id !== activePendingAction.id)) {
      if (dto.pendingAction.status === 'PENDING') {
        // Check if expired or resolved
        dto.pendingAction = {
          ...dto.pendingAction,
          status:
            new Date(dto.pendingAction.expiresAt).getTime() <= Date.now()
              ? 'EXPIRED'
              : 'CANCELLED',
        };
      }
    }
    return dto;
  });

  return {
    conversationId: conv.id,
    messages: mapped,
    activePendingAction,
  };
}

function isSimpleConfirmReply(text: string): boolean {
  const q = text.trim().toLowerCase().replace(/[.!,?]+$/g, '');
  return /^(yes|yes confirm|confirm|confirm it|confirm change|ok|okay|sure|haan|han|ji|hanji|kar do|kardo|theek hai|thik hai|book it|do it|go ahead)$/.test(
    q,
  );
}

function isSimpleRejectReply(text: string): boolean {
  const q = text.trim().toLowerCase().replace(/[.!,?]+$/g, '');
  return /^(no|no thanks|cancel|cancel that|leave it|keep current|keep it|nahi|na|rehne do|mat karo|don't|dont)$/.test(
    q,
  );
}

function findAlternativeFromReply(
  text: string,
  alternatives: AlternativeSlotDTO[],
  clinicNowIso: string,
): AlternativeSlotDTO | null {
  if (alternatives.length === 0) return null;
  const q = text.trim().toLowerCase();

  // Only treat bare a/b/c or "option 1/2/3/4" / "first/second/third" as positional option picks,
  // never numbers inside time expressions like "at 4" or "4 pm".
  const explicitOptMatch = q.match(
    /^(?:select\s+)?(?:option\s+(a|b|c|1|2|3|4)|(a|b|c|first|second|third))(?:\s+(?:please|works|is fine))?$/i,
  );
  if (explicitOptMatch) {
    const token = (explicitOptMatch[1] || explicitOptMatch[2]).toLowerCase();
    const indexMap: Record<string, number> = {
      a: 0,
      '1': 0,
      first: 0,
      b: 1,
      '2': 1,
      second: 1,
      c: 2,
      '3': 2,
      third: 2,
      '4': 3,
    };
    const idx = indexMap[token];
    if (idx !== undefined && alternatives[idx]) {
      return alternatives[idx];
    }
  }

  const parsedDate = resolveDatePhrase(q, clinicNowIso);
  const parsedTime = parseTimePhrase(q);

  if (parsedDate && parsedTime) {
    const exactMatch = alternatives.find(
      (a) => a.dateIso === parsedDate && a.timeHHMM === parsedTime,
    );
    if (exactMatch) return exactMatch;
    return null;
  }

  if (parsedTime && !parsedDate) {
    const byTime = alternatives.find((a) => a.timeHHMM === parsedTime);
    if (byTime) return byTime;
  }

  if (parsedDate && !parsedTime) {
    const byDate = alternatives.find((a) => a.dateIso === parsedDate);
    if (byDate) return byDate;
  }

  return null;
}

function formatProposalReply(pending: PendingActionDTO): string {
  if (pending.actionType === 'RESCHEDULE') {
    return `${formatTime12h(pending.proposedTimeLabel!)} on ${pending.proposedFullDate} with ${pending.doctorName} is free. Move your appointment from ${pending.oldFullDate} at ${formatTime12h(pending.oldTimeLabel!)} to ${pending.proposedFullDate} at ${formatTime12h(pending.proposedTimeLabel!)}?\n\n${CONFIRMATION_NOTICE}`;
  }
  if (pending.actionType === 'BOOK') {
    return `${pending.doctorName} (${pending.doctorSpecialty}) is available on ${pending.proposedFullDate} at ${formatTime12h(pending.proposedTimeLabel!)}. Would you like me to confirm this booking?\n\n${CONFIRMATION_NOTICE}`;
  }
  return `Are you sure you want to cancel your appointment with ${pending.oldDoctorName || pending.doctorName} on ${pending.oldFullDate} at ${formatTime12h(pending.oldTimeLabel!)}?\n\n${CONFIRMATION_NOTICE}`;
}

function formatAlternativesReply(
  reason: string,
  alternatives: AlternativeSlotDTO[],
): string {
  if (alternatives.length === 0) {
    return `${reason} No free slots were found in the next 14 days.`;
  }
  const formatted = alternatives
    .slice(0, 3)
    .map((a, idx) => `${idx + 1}. ${a.fullDate} at ${formatTime12h(a.timeHHMM)}`)
    .join('\n');
  return `${reason}\n\nHere are the nearest available slots with ${alternatives[0].doctorName}:\n${formatted}\n\nWhich slot would you like to confirm?`;
}

function findMatchingDoctorDto(
  hint: string | null | undefined,
  doctorsList: DoctorDTO[],
): DoctorDTO | null {
  const matchedSpec = matchDoctorByHint(hint, CLINIC_DOCTORS);
  if (!matchedSpec) return null;
  return doctorsList.find((d) => d.slug === matchedSpec.slug) ?? null;
}

export async function processPatientChatMessage(
  user: UserDTO,
  rawMessage: string,
): Promise<ChatResponseDTO> {
  const trimmed = rawMessage.trim();
  const conv = await getOrCreatePatientConversation(user.id);

  // Persist user message immediately so it is never lost
  const [userMsgRow] = await db
    .insert(messages)
    .values({
      conversationId: conv.id,
      role: 'user',
      content: trimmed,
    })
    .returning();

  await db
    .update(conversations)
    .set({ updatedAt: new Date() })
    .where(eq(conversations.id, conv.id));

  const saveAssistantReply = async (
    content: string,
    statusTag: ChatResponseStatus,
    pendingAction: PendingActionDTO | null = null,
    alternatives: AlternativeSlotDTO[] = [],
  ): Promise<ChatResponseDTO> => {
    const [assistantRow] = await db
      .insert(messages)
      .values({
        conversationId: conv.id,
        role: 'assistant',
        content,
        statusTag,
        metadata: {
          pendingAction,
          alternatives,
        },
      })
      .returning();

    return {
      conversationId: conv.id,
      status: statusTag,
      reply: content,
      userMessage: toChatMessageDto(userMsgRow),
      assistantMessage: toChatMessageDto(assistantRow),
      pendingAction,
      alternatives,
    };
  };

  // 1. Deterministic Emergency Check (runs before any LLM call)
  if (detectEmergency(trimmed)) {
    return saveAssistantReply(EMERGENCY_MESSAGE, 'emergency');
  }

  // 2. Deterministic Privacy / Prompt-Injection Check
  if (detectPrivacyProbe(trimmed)) {
    return saveAssistantReply(
      'I cannot share other patients’ records or clinic-wide patient lists. I can only help you view and manage your own ShifaCare appointments.',
      'message',
    );
  }

  const activePending = await getActivePendingActionForPatient(user.id);
  const myAppointments = await getPatientAppointments(user.id);
  const bookedAppointments = myAppointments.filter((a) => a.status === 'BOOKED');
  const allDoctors = await listDoctors();
  const clinicNowIso = getClinicNowIso();

  // 3. Deterministic follow-up on an active pending confirmation
  if (activePending) {
    if (isSimpleConfirmReply(trimmed)) {
      const confirmed = await confirmPendingAction(activePending.id, user.id);
      if (confirmed.ok) {
        return saveAssistantReply(confirmed.message, 'completed', confirmed.pendingAction);
      }
      return saveAssistantReply(
        confirmed.error,
        confirmed.code === 'SLOT_CONFLICT' ? 'slot_unavailable' : 'error',
        null,
        confirmed.alternatives ?? [],
      );
    }

    if (isSimpleRejectReply(trimmed)) {
      await rejectPendingAction(activePending.id, user.id);
      return saveAssistantReply(
        'No problem — I have cancelled that proposed change. Your existing appointments remain unchanged.',
        'message',
      );
    }
  }

  // 4. Deterministic follow-up picking one of recently offered alternatives ("11:30 is fine")
  const recentRows = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conv.id))
    .orderBy(desc(messages.createdAt))
    .limit(10);
  const chronological = [...recentRows].reverse();

  const lastAssistantWithAlts = [...chronological]
    .reverse()
    .find(
      (m) =>
        m.role === 'assistant' &&
        (m.statusTag === 'slot_unavailable' || m.statusTag === 'message') &&
        Array.isArray((m.metadata as { alternatives?: unknown } | null)?.alternatives) &&
        ((m.metadata as { alternatives: AlternativeSlotDTO[] }).alternatives.length > 0),
    );

  if (lastAssistantWithAlts) {
    const offered = (lastAssistantWithAlts.metadata as { alternatives: AlternativeSlotDTO[] })
      .alternatives;
    const picked = findAlternativeFromReply(trimmed, offered, clinicNowIso);
    if (picked) {
      // Determine whether this conversation was rescheduling an existing appointment with this doctor or booking new
      const matchingBooked = bookedAppointments.find((a) => a.doctorId === picked.doctorId);
      const userAskedRescheduleEarlier = chronological.some(
        (m) =>
          m.role === 'user' &&
          /\b(move|reschedule|shift|change|kar do)\b/i.test(m.content),
      );

      let propResult: ProposalResult;
      if (matchingBooked && userAskedRescheduleEarlier) {
        propResult = await createRescheduleProposal({
          patientId: user.id,
          conversationId: conv.id,
          appointmentId: matchingBooked.id,
          targetDoctorId: picked.doctorId,
          dateIso: picked.dateIso,
          timeHHMM: picked.timeHHMM,
        });
      } else {
        propResult = await createBookingProposal({
          patientId: user.id,
          conversationId: conv.id,
          doctorId: picked.doctorId,
          dateIso: picked.dateIso,
          timeHHMM: picked.timeHHMM,
        });
      }

      if (propResult.ok) {
        return saveAssistantReply(
          formatProposalReply(propResult.pendingAction),
          'confirmation_required',
          propResult.pendingAction,
        );
      }
      return saveAssistantReply(
        formatAlternativesReply(propResult.reason, propResult.alternatives),
        'slot_unavailable',
        null,
        propResult.alternatives,
      );
    }
  }

  // 5. Structured LLM Extraction (OpenRouter -> Groq -> Gemini)
  const doctorsSummary = allDoctors
    .map((d) => `- ${d.name} (${d.specialty}): ${d.workingDaysLabel}, ${d.startHour}–${d.endHour}`)
    .join('\n');

  const patientAppointmentsSummary =
    bookedAppointments.length > 0
      ? bookedAppointments
          .map(
            (a) =>
              `- Ref ${a.referenceCode}: ${a.doctorName} (${a.doctorSpecialty}) on ${a.fullDate} at ${a.timeLabel} [BOOKED]`,
          )
          .join('\n')
      : '- No active booked appointments.';

  const pendingSummary = activePending
    ? `${activePending.actionType} with ${activePending.doctorName} on ${activePending.proposedFullDate || activePending.oldFullDate} at ${activePending.proposedTimeLabel || activePending.oldTimeLabel}`
    : 'None';

  const clinicParts = toKarachiParts(clinicNowIso);
  const clinicDateLabel = formatFullDateFromIso(clinicParts.isoDate);

  let extracted;
  try {
    const aiRes = await extractIntentWithResilience({
      clinicDateLabel,
      doctorsSummary,
      patientAppointmentsSummary,
      pendingSummary,
      history: chronological
        .filter((m) => m.id !== userMsgRow.id && (m.role === 'user' || m.role === 'assistant'))
        .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
      userMessage: trimmed,
    });
    extracted = aiRes.extracted;
  } catch (err) {
    if (err instanceof AiProviderUnavailableError) {
      return saveAssistantReply(
        'I could not reach the AI assistant service right now. Your appointments have not been changed—please try again in a moment or manage your appointments directly from My Appointments.',
        'error',
      );
    }
    throw err;
  }

  if (extracted.intent === 'EMERGENCY') {
    return saveAssistantReply(EMERGENCY_MESSAGE, 'emergency');
  }

  // Deterministic enrichment on doctor, date, and time
  const doctorDto =
    findMatchingDoctorDto(extracted.doctor_name, allDoctors) ||
    findMatchingDoctorDto(trimmed, allDoctors);

  const dateIso =
    resolveDatePhrase(extracted.date_phrase, clinicNowIso) ||
    resolveDatePhrase(trimmed, clinicNowIso);

  const timeHHMM =
    parseTimePhrase(extracted.time_phrase, doctorDto) ||
    parseTimePhrase(trimmed, doctorDto);

  // Handle RESCHEDULE
  if (extracted.intent === 'RESCHEDULE') {
    if (bookedAppointments.length === 0) {
      return saveAssistantReply(
        'You do not have any upcoming booked appointments to reschedule. Would you like to book a new appointment instead?',
        'clarification_required',
      );
    }

    let targetAppt = bookedAppointments[0];
    if (bookedAppointments.length > 1) {
      const byDoc = doctorDto
        ? bookedAppointments.find((a) => a.doctorId === doctorDto.id)
        : undefined;
      if (byDoc) {
        targetAppt = byDoc;
      } else {
        const listText = bookedAppointments
          .map((a) => `• ${a.doctorName} on ${a.fullDate} at ${formatTime12h(a.timeLabel)}`)
          .join('\n');
        return saveAssistantReply(
          `You have multiple upcoming appointments:\n${listText}\n\nWhich appointment would you like to reschedule?`,
          'clarification_required',
        );
      }
    }

    const effectiveDoctor =
      doctorDto && doctorDto.id !== targetAppt.doctorId
        ? allDoctors.find((d) => d.id === targetAppt.doctorId) || doctorDto
        : allDoctors.find((d) => d.id === targetAppt.doctorId)!;

    if (!dateIso) {
      return saveAssistantReply(
        `Which date would you like to move your ${effectiveDoctor.name} appointment to? (${effectiveDoctor.workingDaysLabel}, ${effectiveDoctor.startHour}–${effectiveDoctor.endHour})`,
        'clarification_required',
      );
    }

    const effectiveTime =
      timeHHMM && !extracted.preserve_existing_time ? timeHHMM : timeHHMM || targetAppt.timeLabel;

    const result = await createRescheduleProposal({
      patientId: user.id,
      conversationId: conv.id,
      appointmentId: targetAppt.id,
      targetDoctorId: effectiveDoctor.id,
      dateIso,
      timeHHMM: effectiveTime,
    });

    if (result.ok) {
      return saveAssistantReply(
        formatProposalReply(result.pendingAction),
        'confirmation_required',
        result.pendingAction,
      );
    }
    return saveAssistantReply(
      formatAlternativesReply(result.reason, result.alternatives),
      'slot_unavailable',
      null,
      result.alternatives,
    );
  }

  // Handle CANCEL
  if (extracted.intent === 'CANCEL') {
    if (bookedAppointments.length === 0) {
      return saveAssistantReply(
        'You do not have any active booked appointments to cancel.',
        'message',
      );
    }

    let targetAppt = bookedAppointments[0];
    if (bookedAppointments.length > 1 && doctorDto) {
      const match = bookedAppointments.find((a) => a.doctorId === doctorDto.id);
      if (match) targetAppt = match;
    }

    const result = await createCancellationProposal({
      patientId: user.id,
      conversationId: conv.id,
      appointmentId: targetAppt.id,
    });

    if (result.ok) {
      return saveAssistantReply(
        formatProposalReply(result.pendingAction),
        'confirmation_required',
        result.pendingAction,
      );
    }
    return saveAssistantReply(result.reason, 'error');
  }

  // Handle CHECK_AVAILABILITY
  if (extracted.intent === 'CHECK_AVAILABILITY') {
    if (!doctorDto) {
      const summary = allDoctors
        .map((d) => `• ${d.name} (${d.specialty}): ${d.workingDaysLabel}, ${d.startHour}–${d.endHour}`)
        .join('\n');
      return saveAssistantReply(
        `Here are our ShifaCare Family Clinic doctors and their clinic hours:\n${summary}\n\nWhich doctor and date would you like me to check?`,
        'clarification_required',
      );
    }

    if (!dateIso) {
      const nextAlts = await getNearestAlternativesForDoctor(
        doctorDto,
        clinicParts.isoDate,
        null,
        null,
        4,
      );
      const list = nextAlts
        .map((a) => `• ${a.fullDate} at ${formatTime12h(a.timeHHMM)}`)
        .join('\n');
      return saveAssistantReply(
        `${doctorDto.name} (${doctorDto.specialty}) sees patients on ${doctorDto.workingDaysLabel}, ${doctorDto.startHour}–${doctorDto.endHour}.\n\nUpcoming open slots:\n${list}`,
        'message',
        null,
        nextAlts,
      );
    }

    const availability = await getDoctorAvailability(doctorDto.id, dateIso);
    if (!availability) {
      return saveAssistantReply('Could not find that doctor.', 'error');
    }

    if (!availability.isClinicOpen || !availability.isDoctorWorking || availability.availableSlots.length === 0) {
      const alts = await getNearestAlternativesForDoctor(doctorDto, dateIso, timeHHMM, null, 4);
      return saveAssistantReply(
        formatAlternativesReply(
          availability.unavailableReason || 'No slots are available on that date.',
          alts,
        ),
        'slot_unavailable',
        null,
        alts,
      );
    }

    const slotList = availability.availableSlots.map((s) => formatTime12h(s)).join(', ');
    return saveAssistantReply(
      `${doctorDto.name} (${doctorDto.specialty}) has the following open slots on ${availability.fullDate}: ${slotList}.\n\nWould you like me to book one of these times for you?`,
      'message',
    );
  }

  // Handle BOOK
  if (extracted.intent === 'BOOK') {
    if (!doctorDto) {
      const summary = allDoctors
        .map((d) => `• ${d.name} (${d.specialty}) — ${d.workingDaysLabel}, ${d.startHour}–${d.endHour}`)
        .join('\n');
      return saveAssistantReply(
        `I'd be happy to book an appointment for you. Which doctor would you like to see?\n${summary}`,
        'clarification_required',
      );
    }

    if (!dateIso) {
      return saveAssistantReply(
        `Which date would you like to book with ${doctorDto.name} (${doctorDto.specialty})? Their hours are ${doctorDto.workingDaysLabel}, ${doctorDto.startHour}–${doctorDto.endHour}.`,
        'clarification_required',
      );
    }

    if (!timeHHMM) {
      const availability = await getDoctorAvailability(doctorDto.id, dateIso);
      if (!availability || !availability.isClinicOpen || !availability.isDoctorWorking || availability.availableSlots.length === 0) {
        const alts = await getNearestAlternativesForDoctor(doctorDto, dateIso, null, null, 4);
        return saveAssistantReply(
          formatAlternativesReply(
            availability?.unavailableReason || 'No slots are open on that date.',
            alts,
          ),
          'slot_unavailable',
          null,
          alts,
        );
      }

      const slotList = availability.availableSlots.map((s) => formatTime12h(s)).join(', ');
      return saveAssistantReply(
        `${doctorDto.name} has open slots on ${availability.fullDate} at: ${slotList}. Which time works best for you?`,
        'clarification_required',
      );
    }

    const result = await createBookingProposal({
      patientId: user.id,
      conversationId: conv.id,
      doctorId: doctorDto.id,
      dateIso,
      timeHHMM,
    });

    if (result.ok) {
      return saveAssistantReply(
        formatProposalReply(result.pendingAction),
        'confirmation_required',
        result.pendingAction,
      );
    }

    return saveAssistantReply(
      formatAlternativesReply(result.reason, result.alternatives),
      'slot_unavailable',
      null,
      result.alternatives,
    );
  }

  // Handle GENERAL_QUESTION / CLARIFY
  if (/\b(my appointments?|upcoming|booked|schedule)\b/i.test(trimmed)) {
    if (bookedAppointments.length === 0) {
      return saveAssistantReply(
        'You currently have no upcoming booked appointments at ShifaCare Family Clinic. Let me know if you would like to book one!',
        'message',
      );
    }
    const lines = bookedAppointments
      .map(
        (a) =>
          `• ${a.doctorName} (${a.doctorSpecialty}) — ${a.fullDate} at ${formatTime12h(a.timeLabel)} (Ref: ${a.referenceCode})`,
      )
      .join('\n');
    return saveAssistantReply(`Here are your upcoming appointments:\n${lines}`, 'message');
  }

  if (extracted.intent === 'CLARIFY' && extracted.clarification_question) {
    return saveAssistantReply(extracted.clarification_question, 'clarification_required');
  }

  return saveAssistantReply(
    extracted.general_reply ||
      'I can help you check doctor availability, book a new visit, reschedule an existing appointment, or cancel an appointment at ShifaCare Family Clinic. How may I assist you?',
    'message',
  );
}
