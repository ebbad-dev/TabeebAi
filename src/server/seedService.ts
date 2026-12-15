import crypto from 'node:crypto';
import { eq, isNull } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { ensureSchemaMigrated } from '../db/migrate.ts';
import {
  appointments,
  changeLogs,
  conversations,
  doctors,
  messages,
  pendingActions,
  qrCredentials,
  qrVerificationEvents,
  users,
} from '../db/schema.ts';
import { CLINIC_DOCTORS, karachiLocalToDate } from '../shared/clinic.ts';
import type { UserRole } from '../shared/types.ts';
import { hashPassword } from './auth.ts';

export const DEMO_USERS: {
  email: string;
  fullName: string;
  role: UserRole;
}[] = [
  { email: 'reception@shifacare.example', fullName: 'ShifaCare Reception', role: 'RECEPTION' },
  { email: 'bilal@shifacare.example', fullName: 'Bilal Hassan', role: 'PATIENT' },
  { email: 'usama@shifacare.example', fullName: 'Usama Tariq', role: 'PATIENT' },
  { email: 'rabia@shifacare.example', fullName: 'Rabia Anwar', role: 'PATIENT' },
  { email: 'hira@shifacare.example', fullName: 'Hira Siddiqui', role: 'PATIENT' },
];

export const SEED_EMAILS = new Set(DEMO_USERS.map((u) => u.email));

export const SEED_APPOINTMENTS: {
  referenceCode: string;
  patientEmail: string;
  doctorSlug: string;
  dateIso: string;
  timeHHMM: string;
  notes: string | null;
}[] = [
  {
    referenceCode: 'TAB-2026-841',
    patientEmail: 'bilal@shifacare.example',
    doctorSlug: 'nadia-rehman',
    dateIso: '2026-12-17',
    timeHHMM: '11:00',
    notes: 'General consultation',
  },
  {
    referenceCode: 'TAB-2026-842',
    patientEmail: 'usama@shifacare.example',
    doctorSlug: 'kashif-mir',
    dateIso: '2026-12-16',
    timeHHMM: '16:00',
    notes: 'Dental checkup',
  },
  {
    referenceCode: 'TAB-2026-843',
    patientEmail: 'rabia@shifacare.example',
    doctorSlug: 'amna-farooq',
    dateIso: '2026-12-17',
    timeHHMM: '11:00',
    notes: 'Paediatric visit for her child',
  },
];

const PAT_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generatePatientReferenceId(): string {
  const bytes = crypto.randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += PAT_ALPHABET[bytes[i] % PAT_ALPHABET.length];
  }
  return `TABIB-PAT-${code}`;
}

let seedPromise: Promise<void> | null = null;

async function ensureUsersAndDoctors(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  resetSeedCredentials = false,
) {
  const defaultPasswordHash = hashPassword('Demo123!');

  for (const u of DEMO_USERS) {
    const existing = await tx.select().from(users).where(eq(users.email, u.email)).limit(1);
    if (existing.length === 0) {
      await tx
        .insert(users)
        .values({
          email: u.email,
          fullName: u.fullName,
          role: u.role,
          patientReferenceId: generatePatientReferenceId(),
          accountStatus: 'ACTIVE',
          passwordHash: defaultPasswordHash,
        })
        .onConflictDoNothing({ target: users.email });
    } else if (resetSeedCredentials) {
      await tx
        .update(users)
        .set({
          fullName: u.fullName,
          role: u.role,
          accountStatus: 'ACTIVE',
          passwordHash: defaultPasswordHash,
          patientReferenceId: existing[0].patientReferenceId || generatePatientReferenceId(),
        })
        .where(eq(users.id, existing[0].id));
    }
  }

  // Backfill unique non-sequential patient_reference_id on any existing users missing one
  const missingRefUsers = await tx
    .select({ id: users.id })
    .from(users)
    .where(isNull(users.patientReferenceId));
  for (const row of missingRefUsers) {
    await tx
      .update(users)
      .set({ patientReferenceId: generatePatientReferenceId() })
      .where(eq(users.id, row.id));
  }

  for (const d of CLINIC_DOCTORS) {
    await tx
      .insert(doctors)
      .values({
        slug: d.slug,
        name: d.name,
        specialty: d.specialty,
        workingDays: d.workingDays,
        workingDaysLabel: d.workingDaysLabel,
        startHour: d.startHour,
        endHour: d.endHour,
        slotMinutes: d.slotMinutes,
      })
      .onConflictDoNothing({ target: doctors.slug });
  }
}

async function insertSeedAppointments(tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) {
  const userRows = await tx.select().from(users);
  const doctorRows = await tx.select().from(doctors);

  const userByEmail = new Map(userRows.map((u) => [u.email, u]));
  const doctorBySlug = new Map(doctorRows.map((d) => [d.slug, d]));

  for (const appt of SEED_APPOINTMENTS) {
    const patient = userByEmail.get(appt.patientEmail);
    const doctor = doctorBySlug.get(appt.doctorSlug);
    if (!patient || !doctor) continue;

    const startAt = karachiLocalToDate(appt.dateIso, appt.timeHHMM);
    const endAt = new Date(startAt.getTime() + doctor.slotMinutes * 60 * 1000);

    await tx
      .insert(appointments)
      .values({
        referenceCode: appt.referenceCode,
        patientId: patient.id,
        doctorId: doctor.id,
        startAt,
        endAt,
        status: 'BOOKED',
        notes: appt.notes,
        checkedInAt: null,
        checkedInByUserId: null,
      })
      .onConflictDoNothing({ target: appointments.referenceCode });
  }
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        await ensureSchemaMigrated();
        await db.transaction(async (tx) => {
          await ensureUsersAndDoctors(tx, false);
          const existingAppts = await tx.select().from(appointments).limit(1);
          if (existingAppts.length === 0) {
            await insertSeedAppointments(tx);
          }
        });
      } catch (error) {
        seedPromise = null;
        throw error;
      }
    })();
  }
  return seedPromise;
}

export async function resetDemoData(): Promise<{ restoredAppointments: number }> {
  await ensureSchemaMigrated();
  await db.transaction(async (tx) => {
    await tx.delete(qrVerificationEvents);
    await tx.delete(qrCredentials);
    await tx.delete(changeLogs);
    await tx.delete(pendingActions);
    await tx.delete(messages);
    await tx.delete(conversations);
    await tx.delete(appointments);
    await ensureUsersAndDoctors(tx, true);
    await insertSeedAppointments(tx);
  });
  seedPromise = Promise.resolve();
  return { restoredAppointments: SEED_APPOINTMENTS.length };
}
