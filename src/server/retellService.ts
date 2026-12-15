import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import {
  CLINIC_DOCTORS,
  formatTime12h,
  matchDoctorByHint,
  parseTimePhrase,
  resolveDatePhrase,
} from '../shared/clinic.ts';
import { getClinicNowIso } from './config.ts';
import { getOrCreatePatientConversation } from './chatOrchestrator.ts';
import {
  confirmPendingAction,
  createBookingProposal,
  createCancellationProposal,
  createRescheduleProposal,
  getActivePendingActionForPatient,
  getDoctorAvailability,
  getPatientAppointments,
  listDoctors,
  rejectPendingAction,
} from './schedulingService.ts';

export interface RetellToolCallPayload {
  name?: string;
  tool_name?: string;
  args?: Record<string, unknown>;
  arguments?: Record<string, unknown>;
  call?: {
    call_id?: string;
    metadata?: {
      patientId?: string;
      patientName?: string;
    };
  };
  metadata?: {
    patientId?: string;
    patientName?: string;
  };
}

/**
 * Executes Retell AI custom server tools strictly through Tabib AI's schedulingService
 * and authenticates every action against the signed-in patientId in call metadata.
 */
export async function executeRetellToolCall(
  payload: RetellToolCallPayload,
): Promise<{ result: string; data?: Record<string, unknown> }> {
  const toolName = String(payload.name || payload.tool_name || '').trim();
  const args = (payload.args || payload.arguments || {}) as Record<string, unknown>;
  const patientId =
    payload.call?.metadata?.patientId || payload.metadata?.patientId || '';

  if (toolName === 'list_doctors') {
    const docs = await listDoctors();
    const text = docs
      .map(
        (d) =>
          `${d.name} (${d.specialty}): ${d.workingDaysLabel}, ${formatTime12h(d.startHour)} to ${formatTime12h(d.endHour)}`,
      )
      .join('; ');
    return { result: text, data: { doctors: docs } };
  }

  if (toolName === 'get_available_slots') {
    const docs = await listDoctors();
    const docHint = String(args['doctor_name'] || args['doctor'] || '');
    const matched = matchDoctorByHint(docHint, CLINIC_DOCTORS);
    const doctor = matched ? docs.find((d) => d.slug === matched.slug) : null;
    if (!doctor) {
      return {
        result:
          'Please specify which ShifaCare doctor you want to check: Dr. Nadia Rehman, Dr. Kashif Mir, or Dr. Amna Farooq.',
      };
    }

    const clinicNowIso = getClinicNowIso();
    const datePhrase = String(args['date'] || args['date_phrase'] || '');
    const dateIso = resolveDatePhrase(datePhrase, clinicNowIso);
    if (!dateIso) {
      return {
        result: `Please provide a specific weekday or date for ${doctor.name} (${doctor.workingDaysLabel}).`,
      };
    }

    const avail = await getDoctorAvailability(doctor.id, dateIso);
    if (!avail) {
      return { result: 'Doctor schedule unavailable.' };
    }
    if (!avail.isClinicOpen || !avail.isDoctorWorking || avail.availableSlots.length === 0) {
      return {
        result: avail.unavailableReason || `No slots open for ${doctor.name} on ${avail.fullDate}.`,
      };
    }

    const openList = avail.availableSlots.map((s) => formatTime12h(s)).join(', ');
    return {
      result: `${doctor.name} (${doctor.specialty}) has open slots on ${avail.fullDate}: ${openList}.`,
      data: { doctorId: doctor.id, dateIso, availableSlots: avail.availableSlots },
    };
  }

  // Remaining tools require an authenticated patientId from session metadata
  if (!patientId) {
    return {
      result:
        'Patient identity is missing for this voice call. Please start the voice session from your signed-in Tabib AI dashboard.',
    };
  }

  const [patient] = await db
    .select({ id: users.id, accountStatus: users.accountStatus })
    .from(users)
    .where(eq(users.id, patientId))
    .limit(1);
  if (!patient || patient.accountStatus !== 'ACTIVE') {
    return { result: 'Your patient account is inactive or unavailable.' };
  }

  if (toolName === 'get_patient_appointments') {
    const appts = await getPatientAppointments(patientId);
    const booked = appts.filter((a) => a.status === 'BOOKED');
    if (booked.length === 0) {
      return { result: 'You currently have no upcoming booked appointments.' };
    }
    const text = booked
      .map(
        (a) =>
          `${a.doctorName} (${a.doctorSpecialty}) on ${a.fullDate} at ${formatTime12h(a.timeLabel)} (Reference ${a.referenceCode})`,
      )
      .join('; ');
    return { result: text, data: { appointments: booked } };
  }

  if (toolName === 'propose_booking' || toolName === 'propose_reschedule') {
    const docs = await listDoctors();
    const docHint = String(args['doctor_name'] || args['doctor'] || '');
    const matched = matchDoctorByHint(docHint, CLINIC_DOCTORS);
    const doctor = matched ? docs.find((d) => d.slug === matched.slug) : null;
    const clinicNowIso = getClinicNowIso();
    const dateIso = resolveDatePhrase(String(args['date'] || ''), clinicNowIso);
    const timeHHMM = parseTimePhrase(String(args['time'] || ''), doctor);

    if (!doctor || !dateIso || !timeHHMM) {
      return {
        result:
          'To prepare a proposal, please specify the doctor, weekday/date, and preferred time.',
      };
    }

    const conv = await getOrCreatePatientConversation(patientId);

    if (toolName === 'propose_booking') {
      const prop = await createBookingProposal({
        patientId,
        conversationId: conv.id,
        doctorId: doctor.id,
        dateIso,
        timeHHMM,
      });
      if (!prop.ok) {
        const altStr = prop.alternatives
          .slice(0, 3)
          .map((a) => `${a.fullDate} at ${formatTime12h(a.timeHHMM)}`)
          .join(', ');
        return {
          result: `${prop.reason}${altStr ? ` Nearest alternatives: ${altStr}.` : ''}`,
        };
      }
      return {
        result: `Proposal prepared to book ${doctor.name} on ${prop.pendingAction.proposedFullDate} at ${formatTime12h(prop.pendingAction.proposedTimeLabel!)}. Please confirm: your appointment will only be updated after confirmation.`,
        data: { pendingActionId: prop.pendingAction.id },
      };
    }

    const appts = (await getPatientAppointments(patientId)).filter((a) => a.status === 'BOOKED');
    const targetAppt = appts.find((a) => a.doctorId === doctor.id) ?? appts[0];
    if (!targetAppt) {
      return { result: 'You have no booked appointment to reschedule.' };
    }

    const prop = await createRescheduleProposal({
      patientId,
      conversationId: conv.id,
      appointmentId: targetAppt.id,
      targetDoctorId: doctor.id,
      dateIso,
      timeHHMM,
    });
    if (!prop.ok) {
      const altStr = prop.alternatives
        .slice(0, 3)
        .map((a) => `${a.fullDate} at ${formatTime12h(a.timeHHMM)}`)
        .join(', ');
      return {
        result: `${prop.reason}${altStr ? ` Nearest alternatives: ${altStr}.` : ''}`,
      };
    }
    return {
      result: `Proposal prepared to move your ${doctor.name} appointment to ${prop.pendingAction.proposedFullDate} at ${formatTime12h(prop.pendingAction.proposedTimeLabel!)}. Please confirm to apply this change.`,
      data: { pendingActionId: prop.pendingAction.id },
    };
  }

  if (toolName === 'propose_cancellation') {
    const appts = (await getPatientAppointments(patientId)).filter((a) => a.status === 'BOOKED');
    if (appts.length === 0) {
      return { result: 'You have no active appointments to cancel.' };
    }
    const conv = await getOrCreatePatientConversation(patientId);
    const prop = await createCancellationProposal({
      patientId,
      conversationId: conv.id,
      appointmentId: appts[0].id,
    });
    if (!prop.ok) {
      return { result: prop.reason };
    }
    return {
      result: `Cancellation proposal ready for ${prop.pendingAction.oldDoctorName} on ${prop.pendingAction.oldFullDate}. Ask the patient to confirm cancellation.`,
      data: { pendingActionId: prop.pendingAction.id },
    };
  }

  if (toolName === 'confirm_pending_action') {
    const pending = await getActivePendingActionForPatient(patientId);
    if (!pending) {
      return { result: 'There is no pending appointment action awaiting confirmation.' };
    }
    const res = await confirmPendingAction(pending.id, patientId);
    if (!res.ok) {
      return { result: res.error };
    }
    return { result: res.message, data: { appointment: res.appointment } };
  }

  if (toolName === 'reject_pending_action') {
    const pending = await getActivePendingActionForPatient(patientId);
    if (!pending) {
      return { result: 'No active pending action to cancel.' };
    }
    const res = await rejectPendingAction(pending.id, patientId);
    return {
      result: res.ok
        ? 'Pending proposal cancelled. Your existing appointment remains unchanged.'
        : res.error,
    };
  }

  return { result: `Unknown voice tool: ${toolName || 'unspecified'}` };
}
