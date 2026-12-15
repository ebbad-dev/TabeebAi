import crypto from 'node:crypto';
import { and, asc, desc, eq, ne } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  appointments,
  changeLogs,
  doctors,
  pendingActions,
  users,
} from '../db/schema.ts';
import {
  CLINIC_DOCTORS,
  findNearestAlternativeSlots,
  formatFullDate,
  formatFullDateFromIso,
  formatTime12h,
  formatTimeLabel,
  generateDoctorDaySlots,
  getClinicNowDate,
  isValidSlotForDoctor,
  karachiLocalToDate,
  toKarachiParts,
  type DoctorScheduleSpec,
} from '../shared/clinic.ts';
import type {
  AlternativeSlotDTO,
  AppointmentDTO,
  AppointmentStatus,
  ChangeAction,
  ChangeLogDTO,
  DoctorDTO,
  PendingActionDTO,
  PendingActionStatus,
  PendingActionType,
  SlotAvailabilityDTO,
  UserRole,
} from '../shared/types.ts';
import { getClinicNowIso } from './config.ts';

const PENDING_ACTION_TTL_MS = 10 * 60 * 1000;

function toDoctorDto(row: typeof doctors.$inferSelect): DoctorDTO {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    specialty: row.specialty,
    workingDays: row.workingDays,
    workingDaysLabel: row.workingDaysLabel,
    startHour: row.startHour,
    endHour: row.endHour,
    slotMinutes: row.slotMinutes,
  };
}

function toScheduleSpec(doc: DoctorDTO): DoctorScheduleSpec {
  return {
    slug: doc.slug,
    name: doc.name,
    specialty: doc.specialty,
    workingDays: doc.workingDays,
    workingDaysLabel: doc.workingDaysLabel,
    startHour: doc.startHour,
    endHour: doc.endHour,
    slotMinutes: doc.slotMinutes,
  };
}

function generateReferenceCode(): string {
  const num = crypto.randomInt(100, 999);
  const suffix = crypto.randomBytes(1).toString('hex').toUpperCase();
  return `TAB-2026-${num}${suffix}`;
}

export async function listDoctors(): Promise<DoctorDTO[]> {
  const rows = await db.select().from(doctors);
  const order = new Map(CLINIC_DOCTORS.map((d, i) => [d.slug, i]));
  return rows
    .map(toDoctorDto)
    .sort((a, b) => (order.get(a.slug) ?? 99) - (order.get(b.slug) ?? 99));
}

export async function getDoctorById(doctorId: string): Promise<DoctorDTO | null> {
  const [row] = await db.select().from(doctors).where(eq(doctors.id, doctorId)).limit(1);
  return row ? toDoctorDto(row) : null;
}

export async function getBookedStartIsosForDoctor(
  doctorId: string,
  excludeAppointmentId?: string | null,
): Promise<string[]> {
  const conditions = [eq(appointments.doctorId, doctorId), eq(appointments.status, 'BOOKED')];
  if (excludeAppointmentId) {
    conditions.push(ne(appointments.id, excludeAppointmentId));
  }
  const rows = await db
    .select({ startAt: appointments.startAt })
    .from(appointments)
    .where(and(...conditions));
  return rows.map((r) => r.startAt.toISOString());
}

export async function getDoctorAvailability(
  doctorId: string,
  dateIso: string,
): Promise<SlotAvailabilityDTO | null> {
  const doctor = await getDoctorById(doctorId);
  if (!doctor) return null;

  const clinicNowIso = getClinicNowIso();
  const bookedIsos = await getBookedStartIsosForDoctor(doctorId);
  const spec = toScheduleSpec(doctor);
  const result = generateDoctorDaySlots(spec, dateIso, bookedIsos, clinicNowIso);

  return {
    doctor,
    dateIso,
    fullDate: formatFullDateFromIso(dateIso),
    isClinicOpen: result.isClinicOpen,
    isDoctorWorking: result.isDoctorWorking,
    unavailableReason: result.unavailableReason,
    slots: result.slots,
    availableSlots: result.availableSlots,
  };
}

export async function getNearestAlternativesForDoctor(
  doctor: DoctorDTO,
  targetIsoDate: string,
  preferredTimeHHMM: string | null,
  excludeAppointmentId?: string | null,
  limit = 4,
): Promise<AlternativeSlotDTO[]> {
  const clinicNowIso = getClinicNowIso();
  const bookedIsos = await getBookedStartIsosForDoctor(doctor.id, excludeAppointmentId);
  const rawAlts = findNearestAlternativeSlots(
    toScheduleSpec(doctor),
    targetIsoDate,
    preferredTimeHHMM,
    bookedIsos,
    clinicNowIso,
    limit,
  );
  return rawAlts.map((alt) => ({
    doctorId: doctor.id,
    doctorName: doctor.name,
    doctorSpecialty: doctor.specialty,
    dateIso: alt.dateIso,
    fullDate: alt.fullDate,
    timeHHMM: alt.timeHHMM,
    startAt: alt.startAt,
    endAt: alt.endAt,
  }));
}

function buildAppointmentDto(
  row: typeof appointments.$inferSelect,
  patient: { id: string; fullName: string; email: string; patientReferenceId?: string | null },
  doctor: { id: string; name: string; specialty: string },
): AppointmentDTO {
  const parts = toKarachiParts(row.startAt);
  return {
    id: row.id,
    referenceCode: row.referenceCode,
    patientId: patient.id,
    patientName: patient.fullName,
    patientEmail: patient.email,
    patientReferenceId: patient.patientReferenceId ?? undefined,
    doctorId: doctor.id,
    doctorName: doctor.name,
    doctorSpecialty: doctor.specialty,
    startAt: row.startAt.toISOString(),
    endAt: row.endAt.toISOString(),
    dateIso: parts.isoDate,
    fullDate: formatFullDate(row.startAt),
    timeLabel: parts.timeHHMM,
    status: row.status as AppointmentStatus,
    notes: row.notes,
    checkedInAt: row.checkedInAt ? row.checkedInAt.toISOString() : null,
  };
}

export async function getPatientAppointments(patientId: string): Promise<AppointmentDTO[]> {
  const rows = await db
    .select({
      appointment: appointments,
      patient: {
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        patientReferenceId: users.patientReferenceId,
      },
      doctor: {
        id: doctors.id,
        name: doctors.name,
        specialty: doctors.specialty,
      },
    })
    .from(appointments)
    .innerJoin(users, eq(appointments.patientId, users.id))
    .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
    .where(eq(appointments.patientId, patientId))
    .orderBy(asc(appointments.startAt));

  return rows.map((r) => buildAppointmentDto(r.appointment, r.patient, r.doctor));
}

async function hydratePendingActionDto(
  row: typeof pendingActions.$inferSelect,
): Promise<PendingActionDTO> {
  const allDocs = await db.select().from(doctors);
  const docMap = new Map(allDocs.map((d) => [d.id, d]));
  const targetDoc = docMap.get(row.doctorId);
  const oldDoc = row.oldDoctorId ? docMap.get(row.oldDoctorId) : null;

  const proposedParts = row.proposedStartAt ? toKarachiParts(row.proposedStartAt) : null;

  return {
    id: row.id,
    patientId: row.patientId,
    conversationId: row.conversationId,
    appointmentId: row.appointmentId,
    actionType: row.actionType as PendingActionType,
    status: row.status as PendingActionStatus,
    doctorId: row.doctorId,
    doctorName: targetDoc?.name ?? 'Unknown Doctor',
    doctorSpecialty: targetDoc?.specialty ?? '',
    oldDoctorName: oldDoc?.name ?? null,
    oldDoctorSpecialty: oldDoc?.specialty ?? null,
    oldStartAt: row.oldStartAt ? row.oldStartAt.toISOString() : null,
    oldFullDate: row.oldStartAt ? formatFullDate(row.oldStartAt) : null,
    oldTimeLabel: row.oldStartAt ? formatTimeLabel(row.oldStartAt) : null,
    proposedStartAt: row.proposedStartAt ? row.proposedStartAt.toISOString() : null,
    proposedEndAt: row.proposedEndAt ? row.proposedEndAt.toISOString() : null,
    proposedDateIso: proposedParts ? proposedParts.isoDate : null,
    proposedFullDate: row.proposedStartAt ? formatFullDate(row.proposedStartAt) : null,
    proposedTimeLabel: proposedParts ? proposedParts.timeHHMM : null,
    expiresAt: row.expiresAt.toISOString(),
    confirmedAt: row.confirmedAt ? row.confirmedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getActivePendingActionForPatient(
  patientId: string,
): Promise<PendingActionDTO | null> {
  const rows = await db
    .select()
    .from(pendingActions)
    .where(and(eq(pendingActions.patientId, patientId), eq(pendingActions.status, 'PENDING')))
    .orderBy(desc(pendingActions.createdAt))
    .limit(1);

  if (rows.length === 0) return null;
  const row = rows[0];
  if (row.expiresAt.getTime() <= Date.now()) {
    await db
      .update(pendingActions)
      .set({ status: 'EXPIRED' })
      .where(eq(pendingActions.id, row.id));
    return null;
  }
  return hydratePendingActionDto(row);
}

export async function getPendingActionsCountForPatient(patientId: string): Promise<number> {
  const rows = await db
    .select()
    .from(pendingActions)
    .where(and(eq(pendingActions.patientId, patientId), eq(pendingActions.status, 'PENDING')));
  const now = Date.now();
  return rows.filter((r) => r.expiresAt.getTime() > now).length;
}

export type ProposalResult =
  | {
      ok: true;
      pendingAction: PendingActionDTO;
    }
  | {
      ok: false;
      code: 'CLINIC_CLOSED' | 'DOCTOR_NOT_WORKING' | 'INVALID_TIME' | 'PAST_SLOT' | 'SLOT_UNAVAILABLE' | 'NOT_FOUND' | 'FORBIDDEN' | 'SAME_SLOT';
      reason: string;
      alternatives: AlternativeSlotDTO[];
    };

export async function createBookingProposal(params: {
  patientId: string;
  conversationId: string | null;
  doctorId: string;
  dateIso: string;
  timeHHMM: string;
}): Promise<ProposalResult> {
  const doctor = await getDoctorById(params.doctorId);
  if (!doctor) {
    return { ok: false, code: 'NOT_FOUND', reason: 'Doctor not found.', alternatives: [] };
  }

  const clinicNowIso = getClinicNowIso();
  const clinicNow = getClinicNowDate(clinicNowIso);
  const spec = toScheduleSpec(doctor);
  const bookedIsos = await getBookedStartIsosForDoctor(doctor.id);
  const daySlots = generateDoctorDaySlots(spec, params.dateIso, bookedIsos, clinicNowIso);

  if (!daySlots.isClinicOpen) {
    const alts = await getNearestAlternativesForDoctor(doctor, params.dateIso, params.timeHHMM);
    return {
      ok: false,
      code: 'CLINIC_CLOSED',
      reason: daySlots.unavailableReason || 'The clinic is closed on that day.',
      alternatives: alts,
    };
  }

  if (!daySlots.isDoctorWorking) {
    const alts = await getNearestAlternativesForDoctor(doctor, params.dateIso, params.timeHHMM);
    return {
      ok: false,
      code: 'DOCTOR_NOT_WORKING',
      reason: daySlots.unavailableReason || `${doctor.name} is not working on that day.`,
      alternatives: alts,
    };
  }

  if (!isValidSlotForDoctor(spec, params.timeHHMM)) {
    const alts = await getNearestAlternativesForDoctor(doctor, params.dateIso, params.timeHHMM);
    return {
      ok: false,
      code: 'INVALID_TIME',
      reason: `${formatTime12h(params.timeHHMM)} is outside ${doctor.name}'s 30-minute clinic slots (${doctor.startHour}–${doctor.endHour}).`,
      alternatives: alts,
    };
  }

  const proposedStart = karachiLocalToDate(params.dateIso, params.timeHHMM);
  const proposedEnd = new Date(proposedStart.getTime() + doctor.slotMinutes * 60 * 1000);

  if (proposedStart.getTime() <= clinicNow.getTime()) {
    const alts = await getNearestAlternativesForDoctor(doctor, params.dateIso, params.timeHHMM);
    return {
      ok: false,
      code: 'PAST_SLOT',
      reason: `${formatFullDateFromIso(params.dateIso)} at ${formatTime12h(params.timeHHMM)} is in the past relative to the clinic clock.`,
      alternatives: alts,
    };
  }

  const slotObj = daySlots.slots.find((s) => s.timeHHMM === params.timeHHMM);
  if (!slotObj || !slotObj.available) {
    const alts = await getNearestAlternativesForDoctor(doctor, params.dateIso, params.timeHHMM);
    return {
      ok: false,
      code: 'SLOT_UNAVAILABLE',
      reason: `${doctor.name} is already booked on ${formatFullDateFromIso(params.dateIso)} at ${formatTime12h(params.timeHHMM)}.`,
      alternatives: alts,
    };
  }

  // Expire prior active pending actions for this patient so confirmation stays single & unambiguous
  await db
    .update(pendingActions)
    .set({ status: 'CANCELLED' })
    .where(and(eq(pendingActions.patientId, params.patientId), eq(pendingActions.status, 'PENDING')));

  const [created] = await db
    .insert(pendingActions)
    .values({
      patientId: params.patientId,
      conversationId: params.conversationId,
      appointmentId: null,
      actionType: 'BOOK',
      doctorId: doctor.id,
      oldDoctorId: null,
      oldStartAt: null,
      proposedStartAt: proposedStart,
      proposedEndAt: proposedEnd,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + PENDING_ACTION_TTL_MS),
    })
    .returning();

  return {
    ok: true,
    pendingAction: await hydratePendingActionDto(created),
  };
}

export async function createRescheduleProposal(params: {
  patientId: string;
  conversationId: string | null;
  appointmentId: string;
  targetDoctorId?: string;
  dateIso: string;
  timeHHMM: string;
}): Promise<ProposalResult> {
  const [appt] = await db
    .select()
    .from(appointments)
    .where(eq(appointments.id, params.appointmentId))
    .limit(1);

  if (!appt) {
    return { ok: false, code: 'NOT_FOUND', reason: 'Appointment not found.', alternatives: [] };
  }
  if (appt.patientId !== params.patientId) {
    return { ok: false, code: 'FORBIDDEN', reason: 'You may only reschedule your own appointments.', alternatives: [] };
  }
  if (appt.status !== 'BOOKED') {
    return { ok: false, code: 'NOT_FOUND', reason: 'Only active booked appointments can be rescheduled.', alternatives: [] };
  }

  const targetDoctorId = params.targetDoctorId || appt.doctorId;
  const doctor = await getDoctorById(targetDoctorId);
  if (!doctor) {
    return { ok: false, code: 'NOT_FOUND', reason: 'Doctor not found.', alternatives: [] };
  }

  const clinicNowIso = getClinicNowIso();
  const clinicNow = getClinicNowDate(clinicNowIso);
  const spec = toScheduleSpec(doctor);
  const bookedIsos = await getBookedStartIsosForDoctor(doctor.id, appt.id);
  const daySlots = generateDoctorDaySlots(spec, params.dateIso, bookedIsos, clinicNowIso);

  if (!daySlots.isClinicOpen) {
    const alts = await getNearestAlternativesForDoctor(
      doctor,
      params.dateIso,
      params.timeHHMM,
      appt.id,
    );
    return {
      ok: false,
      code: 'CLINIC_CLOSED',
      reason: daySlots.unavailableReason || 'The clinic is closed on that day.',
      alternatives: alts,
    };
  }

  if (!daySlots.isDoctorWorking) {
    const alts = await getNearestAlternativesForDoctor(
      doctor,
      params.dateIso,
      params.timeHHMM,
      appt.id,
    );
    return {
      ok: false,
      code: 'DOCTOR_NOT_WORKING',
      reason: daySlots.unavailableReason || `${doctor.name} does not work on that day.`,
      alternatives: alts,
    };
  }

  if (!isValidSlotForDoctor(spec, params.timeHHMM)) {
    const alts = await getNearestAlternativesForDoctor(
      doctor,
      params.dateIso,
      params.timeHHMM,
      appt.id,
    );
    return {
      ok: false,
      code: 'INVALID_TIME',
      reason: `${formatTime12h(params.timeHHMM)} is outside ${doctor.name}'s 30-minute clinic slots (${doctor.startHour}–${doctor.endHour}).`,
      alternatives: alts,
    };
  }

  const proposedStart = karachiLocalToDate(params.dateIso, params.timeHHMM);
  const proposedEnd = new Date(proposedStart.getTime() + doctor.slotMinutes * 60 * 1000);

  if (proposedStart.getTime() === appt.startAt.getTime() && doctor.id === appt.doctorId) {
    const alts = await getNearestAlternativesForDoctor(
      doctor,
      params.dateIso,
      params.timeHHMM,
      appt.id,
    );
    return {
      ok: false,
      code: 'SAME_SLOT',
      reason: `Your appointment is already scheduled for ${formatFullDateFromIso(params.dateIso)} at ${formatTime12h(params.timeHHMM)}.`,
      alternatives: alts,
    };
  }

  if (proposedStart.getTime() <= clinicNow.getTime()) {
    const alts = await getNearestAlternativesForDoctor(
      doctor,
      params.dateIso,
      params.timeHHMM,
      appt.id,
    );
    return {
      ok: false,
      code: 'PAST_SLOT',
      reason: `${formatFullDateFromIso(params.dateIso)} at ${formatTime12h(params.timeHHMM)} is in the past relative to the clinic clock.`,
      alternatives: alts,
    };
  }

  const slotObj = daySlots.slots.find((s) => s.timeHHMM === params.timeHHMM);
  if (!slotObj || !slotObj.available) {
    const alts = await getNearestAlternativesForDoctor(
      doctor,
      params.dateIso,
      params.timeHHMM,
      appt.id,
    );
    return {
      ok: false,
      code: 'SLOT_UNAVAILABLE',
      reason: `${doctor.name} is already booked on ${formatFullDateFromIso(params.dateIso)} at ${formatTime12h(params.timeHHMM)}.`,
      alternatives: alts,
    };
  }

  await db
    .update(pendingActions)
    .set({ status: 'CANCELLED' })
    .where(and(eq(pendingActions.patientId, params.patientId), eq(pendingActions.status, 'PENDING')));

  const [created] = await db
    .insert(pendingActions)
    .values({
      patientId: params.patientId,
      conversationId: params.conversationId,
      appointmentId: appt.id,
      actionType: 'RESCHEDULE',
      doctorId: doctor.id,
      oldDoctorId: appt.doctorId,
      oldStartAt: appt.startAt,
      proposedStartAt: proposedStart,
      proposedEndAt: proposedEnd,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + PENDING_ACTION_TTL_MS),
    })
    .returning();

  return {
    ok: true,
    pendingAction: await hydratePendingActionDto(created),
  };
}

export async function createCancellationProposal(params: {
  patientId: string;
  conversationId: string | null;
  appointmentId: string;
}): Promise<ProposalResult> {
  const [appt] = await db
    .select()
    .from(appointments)
    .where(eq(appointments.id, params.appointmentId))
    .limit(1);

  if (!appt) {
    return { ok: false, code: 'NOT_FOUND', reason: 'Appointment not found.', alternatives: [] };
  }
  if (appt.patientId !== params.patientId) {
    return { ok: false, code: 'FORBIDDEN', reason: 'You may only cancel your own appointments.', alternatives: [] };
  }
  if (appt.status !== 'BOOKED') {
    return { ok: false, code: 'NOT_FOUND', reason: 'Only active booked appointments can be cancelled.', alternatives: [] };
  }

  await db
    .update(pendingActions)
    .set({ status: 'CANCELLED' })
    .where(and(eq(pendingActions.patientId, params.patientId), eq(pendingActions.status, 'PENDING')));

  const [created] = await db
    .insert(pendingActions)
    .values({
      patientId: params.patientId,
      conversationId: params.conversationId,
      appointmentId: appt.id,
      actionType: 'CANCEL',
      doctorId: appt.doctorId,
      oldDoctorId: appt.doctorId,
      oldStartAt: appt.startAt,
      proposedStartAt: null,
      proposedEndAt: null,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + PENDING_ACTION_TTL_MS),
    })
    .returning();

  return {
    ok: true,
    pendingAction: await hydratePendingActionDto(created),
  };
}

export type ConfirmResult =
  | {
      ok: true;
      appointment: AppointmentDTO;
      pendingAction: PendingActionDTO;
      message: string;
    }
  | {
      ok: false;
      httpStatus: 400 | 403 | 404 | 409 | 410;
      code: 'NOT_FOUND' | 'FORBIDDEN' | 'ALREADY_CONFIRMED' | 'CANCELLED' | 'EXPIRED' | 'SLOT_CONFLICT';
      error: string;
      alternatives?: AlternativeSlotDTO[];
    };

export async function confirmPendingAction(
  actionId: string,
  patientId: string,
): Promise<ConfirmResult> {
  try {
    const result = await db.transaction(async (tx) => {
      const [action] = await tx
        .select()
        .from(pendingActions)
        .where(eq(pendingActions.id, actionId))
        .limit(1);

      if (!action) {
        return {
          ok: false as const,
          httpStatus: 404 as const,
          code: 'NOT_FOUND' as const,
          error: 'Pending confirmation not found.',
        };
      }

      if (action.patientId !== patientId) {
        return {
          ok: false as const,
          httpStatus: 403 as const,
          code: 'FORBIDDEN' as const,
          error: 'You are not authorized to confirm this action.',
        };
      }

      if (action.status === 'CONFIRMED') {
        return {
          ok: false as const,
          httpStatus: 409 as const,
          code: 'ALREADY_CONFIRMED' as const,
          error: 'This appointment change has already been confirmed.',
        };
      }

      if (action.status === 'CANCELLED') {
        return {
          ok: false as const,
          httpStatus: 400 as const,
          code: 'CANCELLED' as const,
          error: 'This proposal was cancelled and can no longer be confirmed.',
        };
      }

      if (action.status === 'EXPIRED' || action.expiresAt.getTime() <= Date.now()) {
        await tx
          .update(pendingActions)
          .set({ status: 'EXPIRED' })
          .where(eq(pendingActions.id, action.id));
        return {
          ok: false as const,
          httpStatus: 410 as const,
          code: 'EXPIRED' as const,
          error: 'This confirmation window has expired. Your existing appointment was not changed.',
        };
      }

      const [patientRow] = await tx
        .select()
        .from(users)
        .where(eq(users.id, patientId))
        .limit(1);
      const [doctorRow] = await tx
        .select()
        .from(doctors)
        .where(eq(doctors.id, action.doctorId))
        .limit(1);

      if (!patientRow || !doctorRow) {
        return {
          ok: false as const,
          httpStatus: 404 as const,
          code: 'NOT_FOUND' as const,
          error: 'Patient or doctor record could not be found.',
        };
      }

      let savedAppt: typeof appointments.$inferSelect;
      let changeAction: ChangeAction;
      let previousStart: Date | null = null;
      let newStart: Date | null = null;
      let note = '';

      if (action.actionType === 'BOOK') {
        if (!action.proposedStartAt || !action.proposedEndAt) {
          return {
            ok: false as const,
            httpStatus: 400 as const,
            code: 'NOT_FOUND' as const,
            error: 'Invalid booking proposal time.',
          };
        }

        // Re-check inside transaction
        const conflicts = await tx
          .select()
          .from(appointments)
          .where(
            and(
              eq(appointments.doctorId, doctorRow.id),
              eq(appointments.startAt, action.proposedStartAt),
              eq(appointments.status, 'BOOKED'),
            ),
          )
          .limit(1);

        if (conflicts.length > 0) {
          await tx
            .update(pendingActions)
            .set({ status: 'CANCELLED' })
            .where(eq(pendingActions.id, action.id));
          return {
            ok: false as const,
            httpStatus: 409 as const,
            code: 'SLOT_CONFLICT' as const,
            error: 'That slot was just booked by another patient. Please pick an available alternative.',
            conflictDoctor: toDoctorDto(doctorRow),
            conflictStartAt: action.proposedStartAt,
          };
        }

        const [inserted] = await tx
          .insert(appointments)
          .values({
            referenceCode: generateReferenceCode(),
            patientId,
            doctorId: doctorRow.id,
            startAt: action.proposedStartAt,
            endAt: action.proposedEndAt,
            status: 'BOOKED',
            notes: 'Booked via Tabib AI',
          })
          .returning();

        savedAppt = inserted;
        changeAction = 'BOOKED';
        newStart = action.proposedStartAt;
        note = `Booked with ${doctorRow.name} for ${formatFullDate(newStart)} at ${formatTime12h(formatTimeLabel(newStart))}`;
      } else if (action.actionType === 'RESCHEDULE') {
        if (!action.appointmentId || !action.proposedStartAt || !action.proposedEndAt) {
          return {
            ok: false as const,
            httpStatus: 400 as const,
            code: 'NOT_FOUND' as const,
            error: 'Missing appointment or target time for reschedule.',
          };
        }

        const [existingAppt] = await tx
          .select()
          .from(appointments)
          .where(eq(appointments.id, action.appointmentId))
          .limit(1);

        if (!existingAppt || existingAppt.patientId !== patientId || existingAppt.status !== 'BOOKED') {
          return {
            ok: false as const,
            httpStatus: 404 as const,
            code: 'NOT_FOUND' as const,
            error: 'Original booked appointment could not be found.',
          };
        }

        const conflicts = await tx
          .select()
          .from(appointments)
          .where(
            and(
              eq(appointments.doctorId, doctorRow.id),
              eq(appointments.startAt, action.proposedStartAt),
              eq(appointments.status, 'BOOKED'),
              ne(appointments.id, existingAppt.id),
            ),
          )
          .limit(1);

        if (conflicts.length > 0) {
          await tx
            .update(pendingActions)
            .set({ status: 'CANCELLED' })
            .where(eq(pendingActions.id, action.id));
          return {
            ok: false as const,
            httpStatus: 409 as const,
            code: 'SLOT_CONFLICT' as const,
            error: 'That slot was just booked by another patient. Your original appointment remains unchanged.',
            conflictDoctor: toDoctorDto(doctorRow),
            conflictStartAt: action.proposedStartAt,
            excludeApptId: existingAppt.id,
          };
        }

        previousStart = existingAppt.startAt;
        newStart = action.proposedStartAt;

        const [updated] = await tx
          .update(appointments)
          .set({
            doctorId: doctorRow.id,
            startAt: action.proposedStartAt,
            endAt: action.proposedEndAt,
            updatedAt: new Date(),
          })
          .where(eq(appointments.id, existingAppt.id))
          .returning();

        savedAppt = updated;
        changeAction = 'RESCHEDULED';
        note = `Rescheduled from ${formatFullDate(previousStart)} ${formatTime12h(formatTimeLabel(previousStart))} to ${formatFullDate(newStart)} ${formatTime12h(formatTimeLabel(newStart))} by patient`;
      } else {
        // CANCEL
        if (!action.appointmentId) {
          return {
            ok: false as const,
            httpStatus: 400 as const,
            code: 'NOT_FOUND' as const,
            error: 'Missing appointment for cancellation.',
          };
        }

        const [existingAppt] = await tx
          .select()
          .from(appointments)
          .where(eq(appointments.id, action.appointmentId))
          .limit(1);

        if (!existingAppt || existingAppt.patientId !== patientId || existingAppt.status !== 'BOOKED') {
          return {
            ok: false as const,
            httpStatus: 404 as const,
            code: 'NOT_FOUND' as const,
            error: 'Active appointment could not be found.',
          };
        }

        previousStart = existingAppt.startAt;

        const [updated] = await tx
          .update(appointments)
          .set({
            status: 'CANCELLED',
            updatedAt: new Date(),
          })
          .where(eq(appointments.id, existingAppt.id))
          .returning();

        savedAppt = updated;
        changeAction = 'CANCELLED';
        note = `Cancelled appointment on ${formatFullDate(previousStart)} at ${formatTime12h(formatTimeLabel(previousStart))} by patient`;
      }

      const confirmedAt = new Date();
      const [confirmedAction] = await tx
        .update(pendingActions)
        .set({
          status: 'CONFIRMED',
          confirmedAt,
          appointmentId: savedAppt.id,
        })
        .where(eq(pendingActions.id, action.id))
        .returning();

      await tx.insert(changeLogs).values({
        appointmentId: savedAppt.id,
        patientId,
        doctorId: doctorRow.id,
        action: changeAction,
        previousStartAt: previousStart,
        newStartAt: newStart,
        changedByUserId: patientId,
        changedByRole: 'PATIENT',
        note,
      });

      const apptDto = buildAppointmentDto(savedAppt, patientRow, doctorRow);
      const pendingDto = await hydratePendingActionDto(confirmedAction);

      const message =
        changeAction === 'BOOKED'
          ? `Confirmed! Your appointment with ${doctorRow.name} is booked for ${apptDto.fullDate} at ${formatTime12h(apptDto.timeLabel)} (Ref: ${apptDto.referenceCode}).`
          : changeAction === 'RESCHEDULED'
            ? `Confirmed! Your appointment with ${doctorRow.name} has been moved to ${apptDto.fullDate} at ${formatTime12h(apptDto.timeLabel)} (Ref: ${apptDto.referenceCode}).`
            : `Confirmed! Your appointment with ${doctorRow.name} on ${formatFullDate(previousStart!)} at ${formatTime12h(formatTimeLabel(previousStart!))} has been cancelled.`;

      return {
        ok: true as const,
        appointment: apptDto,
        pendingAction: pendingDto,
        message,
      };
    });

    if (!result.ok && result.code === 'SLOT_CONFLICT' && 'conflictDoctor' in result && result.conflictDoctor) {
      const parts = toKarachiParts(result.conflictStartAt);
      const alternatives = await getNearestAlternativesForDoctor(
        result.conflictDoctor,
        parts.isoDate,
        parts.timeHHMM,
        result.excludeApptId,
      );
      return {
        ok: false,
        httpStatus: 409,
        code: 'SLOT_CONFLICT',
        error: result.error,
        alternatives,
      };
    }

    if (!result.ok) {
      return result;
    }

    return result;
  } catch (error: unknown) {
    // Handle PostgreSQL unique_active_doctor_slot race condition (23505)
    const pgCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? (error as { code?: string }).code
        : undefined;
    if (pgCode === '23505') {
      const [action] = await db
        .select()
        .from(pendingActions)
        .where(eq(pendingActions.id, actionId))
        .limit(1);
      if (action) {
        await db
          .update(pendingActions)
          .set({ status: 'CANCELLED' })
          .where(eq(pendingActions.id, action.id));
        const doc = await getDoctorById(action.doctorId);
        let alts: AlternativeSlotDTO[] = [];
        if (doc && action.proposedStartAt) {
          const p = toKarachiParts(action.proposedStartAt);
          alts = await getNearestAlternativesForDoctor(doc, p.isoDate, p.timeHHMM, action.appointmentId);
        }
        return {
          ok: false,
          httpStatus: 409,
          code: 'SLOT_CONFLICT',
          error: 'That slot was just booked by another patient. Your original appointment remains unchanged.',
          alternatives: alts,
        };
      }
    }
    throw error;
  }
}

export async function rejectPendingAction(
  actionId: string,
  patientId: string,
): Promise<
  | { ok: true; pendingAction: PendingActionDTO }
  | { ok: false; httpStatus: 400 | 403 | 404; error: string }
> {
  const [action] = await db
    .select()
    .from(pendingActions)
    .where(eq(pendingActions.id, actionId))
    .limit(1);

  if (!action) {
    return { ok: false, httpStatus: 404, error: 'Pending action not found.' };
  }
  if (action.patientId !== patientId) {
    return { ok: false, httpStatus: 403, error: 'Forbidden.' };
  }
  if (action.status !== 'PENDING') {
    return {
      ok: false,
      httpStatus: 400,
      error: `This proposal is already ${action.status.toLowerCase()}.`,
    };
  }

  const [updated] = await db
    .update(pendingActions)
    .set({ status: 'CANCELLED' })
    .where(eq(pendingActions.id, action.id))
    .returning();

  return { ok: true, pendingAction: await hydratePendingActionDto(updated) };
}

export async function getReceptionAppointments(filters?: {
  doctorId?: string;
  dateIso?: string;
  status?: string;
  search?: string;
}): Promise<{
  appointments: AppointmentDTO[];
  summary: {
    total: number;
    booked: number;
    cancelled: number;
    completed: number;
    doctorsCount: number;
  };
}> {
  const rows = await db
    .select({
      appointment: appointments,
      patient: {
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        patientReferenceId: users.patientReferenceId,
      },
      doctor: {
        id: doctors.id,
        name: doctors.name,
        specialty: doctors.specialty,
      },
    })
    .from(appointments)
    .innerJoin(users, eq(appointments.patientId, users.id))
    .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
    .orderBy(asc(appointments.startAt));

  const allDtos = rows.map((r) => buildAppointmentDto(r.appointment, r.patient, r.doctor));

  const filtered = allDtos.filter((item) => {
    if (filters?.doctorId && filters.doctorId !== 'all' && item.doctorId !== filters.doctorId) {
      return false;
    }
    if (filters?.dateIso && filters.dateIso !== 'all' && item.dateIso !== filters.dateIso) {
      return false;
    }
    if (filters?.status && filters.status !== 'all' && item.status !== filters.status) {
      return false;
    }
    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      if (
        q &&
        !item.patientName.toLowerCase().includes(q) &&
        !item.doctorName.toLowerCase().includes(q) &&
        !item.referenceCode.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const allDocs = await listDoctors();
  return {
    appointments: filtered,
    summary: {
      total: allDtos.length,
      booked: allDtos.filter((a) => a.status === 'BOOKED').length,
      cancelled: allDtos.filter((a) => a.status === 'CANCELLED').length,
      completed: allDtos.filter((a) => a.status === 'COMPLETED').length,
      doctorsCount: allDocs.length,
    },
  };
}

export async function getReceptionChangeHistory(): Promise<ChangeLogDTO[]> {
  const rows = await db
    .select({
      log: changeLogs,
      appointmentRef: appointments.referenceCode,
      patientName: users.fullName,
      doctorName: doctors.name,
      doctorSpecialty: doctors.specialty,
    })
    .from(changeLogs)
    .innerJoin(appointments, eq(changeLogs.appointmentId, appointments.id))
    .innerJoin(users, eq(changeLogs.patientId, users.id))
    .innerJoin(doctors, eq(changeLogs.doctorId, doctors.id))
    .orderBy(desc(changeLogs.createdAt));

  const actorRows = await db.select({ id: users.id, fullName: users.fullName }).from(users);
  const actorMap = new Map(actorRows.map((u) => [u.id, u.fullName]));

  return rows.map((r) => ({
    id: r.log.id,
    appointmentId: r.log.appointmentId,
    referenceCode: r.appointmentRef,
    patientId: r.log.patientId,
    patientName: r.patientName,
    doctorId: r.log.doctorId,
    doctorName: r.doctorName,
    doctorSpecialty: r.doctorSpecialty,
    action: r.log.action as ChangeAction,
    previousStartAt: r.log.previousStartAt ? r.log.previousStartAt.toISOString() : null,
    previousFullDate: r.log.previousStartAt ? formatFullDate(r.log.previousStartAt) : null,
    previousTimeLabel: r.log.previousStartAt ? formatTimeLabel(r.log.previousStartAt) : null,
    newStartAt: r.log.newStartAt ? r.log.newStartAt.toISOString() : null,
    newFullDate: r.log.newStartAt ? formatFullDate(r.log.newStartAt) : null,
    newTimeLabel: r.log.newStartAt ? formatTimeLabel(r.log.newStartAt) : null,
    changedByName: actorMap.get(r.log.changedByUserId) ?? 'Clinic User',
    changedByRole: r.log.changedByRole as UserRole,
    note: r.log.note,
    createdAt: r.log.createdAt.toISOString(),
  }));
}

export async function markAppointmentCheckedIn(params: {
  appointmentId: string;
  receptionUserId: string;
}): Promise<
  | { ok: true; appointment: AppointmentDTO }
  | { ok: false; httpStatus: 400 | 404; error: string }
> {
  const [apptRow] = await db
    .select()
    .from(appointments)
    .where(eq(appointments.id, params.appointmentId))
    .limit(1);

  if (!apptRow) {
    return { ok: false, httpStatus: 404, error: 'Appointment not found.' };
  }
  if (apptRow.status !== 'BOOKED') {
    return {
      ok: false,
      httpStatus: 400,
      error: 'Only active booked appointments can be checked in.',
    };
  }

  const now = new Date();
  const [updated] = await db
    .update(appointments)
    .set({
      checkedInAt: apptRow.checkedInAt ?? now,
      checkedInByUserId: apptRow.checkedInByUserId ?? params.receptionUserId,
      updatedAt: now,
    })
    .where(eq(appointments.id, apptRow.id))
    .returning();

  const [patientRow] = await db
    .select()
    .from(users)
    .where(eq(users.id, updated.patientId))
    .limit(1);
  const [doctorRow] = await db
    .select()
    .from(doctors)
    .where(eq(doctors.id, updated.doctorId))
    .limit(1);

  if (!patientRow || !doctorRow) {
    return { ok: false, httpStatus: 404, error: 'Related patient or doctor missing.' };
  }

  return {
    ok: true,
    appointment: buildAppointmentDto(updated, patientRow, doctorRow),
  };
}

