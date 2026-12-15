import crypto from 'node:crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { qrCredentials, qrVerificationEvents, users } from '../db/schema.ts';
import { evaluateQrCredentialState, formatQrPayload, parseQrScanInput } from '../shared/qr.ts';
import type {
  AccountStatus,
  QrPassDTO,
  QrVerificationEventDTO,
  QrVerificationResultDTO,
} from '../shared/types.ts';
import { getPatientAppointments } from './schedulingService.ts';

const QR_TTL_MS = 10 * 60 * 1000; // 10 minutes
const QR_REFRESH_WINDOW_MS = 60 * 1000;
const QR_MAX_REFRESHES_PER_MIN = 15;

const refreshBuckets = new Map<string, number[]>();

function hashQrToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

function checkRefreshRateLimit(patientId: string): boolean {
  const now = Date.now();
  const prev = refreshBuckets.get(patientId) ?? [];
  const recent = prev.filter((ts) => now - ts < QR_REFRESH_WINDOW_MS);
  if (recent.length >= QR_REFRESH_WINDOW_MS && recent.length >= QR_MAX_REFRESHES_PER_MIN) {
    refreshBuckets.set(patientId, recent);
    return false;
  }
  if (recent.length >= QR_MAX_REFRESHES_PER_MIN) {
    refreshBuckets.set(patientId, recent);
    return false;
  }
  recent.push(now);
  refreshBuckets.set(patientId, recent);
  return true;
}

export async function issuePatientQrPass(patientId: string): Promise<
  | { ok: true; pass: QrPassDTO }
  | { ok: false; httpStatus: 403 | 404 | 429; error: string }
> {
  if (!checkRefreshRateLimit(patientId)) {
    return {
      ok: false,
      httpStatus: 429,
      error: 'Too many QR refresh requests. Please wait a moment before generating a new code.',
    };
  }

  const [patient] = await db.select().from(users).where(eq(users.id, patientId)).limit(1);
  if (!patient) {
    return { ok: false, httpStatus: 404, error: 'Patient account not found.' };
  }
  if (patient.accountStatus !== 'ACTIVE') {
    return { ok: false, httpStatus: 403, error: 'Account is inactive.' };
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + QR_TTL_MS);
  const rawToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = hashQrToken(rawToken);
  const tokenPreview = rawToken.slice(-6);

  await db.transaction(async (tx) => {
    await tx
      .update(qrCredentials)
      .set({ revokedAt: now })
      .where(
        and(
          eq(qrCredentials.patientId, patient.id),
          isNull(qrCredentials.revokedAt),
          isNull(qrCredentials.usedAt),
        ),
      );

    await tx.insert(qrCredentials).values({
      patientId: patient.id,
      tokenHash,
      tokenPreview,
      issuedAt: now,
      expiresAt,
    });
  });

  const appts = await getPatientAppointments(patient.id);
  const nextBooked = appts.find((a) => a.status === 'BOOKED') ?? null;

  return {
    ok: true,
    pass: {
      qrPayload: formatQrPayload(rawToken),
      patientReferenceId: patient.patientReferenceId || 'TABIB-PAT-PENDING',
      fullName: patient.fullName,
      accountStatus: patient.accountStatus as AccountStatus,
      issuedAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      nextBookedAppointment: nextBooked,
    },
  };
}

export async function verifyQrOrManualPatient(params: {
  rawInput: string;
  verifiedByUserId: string;
}): Promise<QrVerificationResultDTO> {
  const parsed = parseQrScanInput(params.rawInput);
  const now = new Date();

  if (parsed.kind === 'PATIENT_REF') {
    return verifyManualPatientReference({
      patientReferenceId: parsed.patientReferenceId,
      verifiedByUserId: params.verifiedByUserId,
    });
  }

  if (parsed.kind === 'INVALID') {
    await db.insert(qrVerificationEvents).values({
      credentialId: null,
      patientId: null,
      verifiedByUserId: params.verifiedByUserId,
      method: 'QR_SCAN',
      outcome: 'INVALID',
      note: 'Malformed or unrecognized QR payload',
    });
    return {
      valid: false,
      status: 'INVALID',
      method: 'QR_SCAN',
      message: 'Unrecognized QR credential. Please ask the patient to refresh their digital pass.',
      verifiedAt: now.toISOString(),
    };
  }

  const tokenHash = hashQrToken(parsed.token);

  const result = await db.transaction(async (tx) => {
    const [cred] = await tx
      .select()
      .from(qrCredentials)
      .where(eq(qrCredentials.tokenHash, tokenHash))
      .limit(1);

    if (!cred) {
      await tx.insert(qrVerificationEvents).values({
        credentialId: null,
        patientId: null,
        verifiedByUserId: params.verifiedByUserId,
        method: 'QR_SCAN',
        outcome: 'INVALID',
        note: 'QR token not found',
      });
      return {
        outcome: 'INVALID' as const,
        patient: null,
      };
    }

    const [patient] = await tx
      .select()
      .from(users)
      .where(eq(users.id, cred.patientId))
      .limit(1);

    const outcome = evaluateQrCredentialState({
      exists: true,
      revokedAt: cred.revokedAt,
      usedAt: cred.usedAt,
      expiresAt: cred.expiresAt,
      accountStatus: patient?.accountStatus ?? null,
      now,
    });

    if (outcome === 'VALID' && patient) {
      await tx
        .update(qrCredentials)
        .set({ usedAt: now })
        .where(eq(qrCredentials.id, cred.id));
    }

    await tx.insert(qrVerificationEvents).values({
      credentialId: cred.id,
      patientId: patient?.id ?? null,
      verifiedByUserId: params.verifiedByUserId,
      method: 'QR_SCAN',
      outcome,
      note:
        outcome === 'VALID'
          ? `QR pass verified (${patient?.patientReferenceId ?? ''})`
          : `Verification rejected: ${outcome}`,
    });

    return { outcome, patient: patient ?? null };
  });

  if (result.outcome !== 'VALID' || !result.patient) {
    const messages: Record<string, string> = {
      INVALID: 'Invalid QR credential.',
      REVOKED: 'This QR pass was replaced or revoked. Ask the patient to show their latest pass.',
      REPLAYED: 'This QR pass has already been scanned. Ask the patient to tap Refresh QR.',
      EXPIRED: 'This QR pass has expired (10-minute window). Ask the patient to refresh it.',
      INACTIVE: 'Patient account is currently inactive. Review account status in Users.',
    };
    return {
      valid: false,
      status: result.outcome,
      method: 'QR_SCAN',
      message: messages[result.outcome] || 'Verification failed.',
      verifiedAt: now.toISOString(),
      patient: result.patient
        ? {
            id: result.patient.id,
            fullName: result.patient.fullName,
            email: result.patient.email,
            patientReferenceId: result.patient.patientReferenceId || 'TABIB-PAT-PENDING',
            accountStatus: result.patient.accountStatus as AccountStatus,
          }
        : undefined,
    };
  }

  const appts = await getPatientAppointments(result.patient.id);
  return {
    valid: true,
    status: 'VALID',
    method: 'QR_SCAN',
    message: `Patient identity verified for ${result.patient.fullName}.`,
    verifiedAt: now.toISOString(),
    patient: {
      id: result.patient.id,
      fullName: result.patient.fullName,
      email: result.patient.email,
      patientReferenceId: result.patient.patientReferenceId || 'TABIB-PAT-PENDING',
      accountStatus: result.patient.accountStatus as AccountStatus,
    },
    appointments: appts,
  };
}

export async function verifyManualPatientReference(params: {
  patientReferenceId: string;
  verifiedByUserId: string;
}): Promise<QrVerificationResultDTO> {
  const ref = params.patientReferenceId.trim().toUpperCase();
  const now = new Date();

  const [patient] = await db
    .select()
    .from(users)
    .where(eq(users.patientReferenceId, ref))
    .limit(1);

  if (!patient) {
    await db.insert(qrVerificationEvents).values({
      credentialId: null,
      patientId: null,
      verifiedByUserId: params.verifiedByUserId,
      method: 'MANUAL_ID',
      outcome: 'INVALID',
      note: `Manual lookup failed for ${ref}`,
    });
    return {
      valid: false,
      status: 'INVALID',
      method: 'MANUAL_ID',
      message: `No patient found with reference ID ${ref}.`,
      verifiedAt: now.toISOString(),
    };
  }

  if (patient.accountStatus !== 'ACTIVE') {
    await db.insert(qrVerificationEvents).values({
      credentialId: null,
      patientId: patient.id,
      verifiedByUserId: params.verifiedByUserId,
      method: 'MANUAL_ID',
      outcome: 'INACTIVE',
      note: `Manual lookup blocked: account inactive (${ref})`,
    });
    return {
      valid: false,
      status: 'INACTIVE',
      method: 'MANUAL_ID',
      message: `${patient.fullName}'s account is currently inactive.`,
      verifiedAt: now.toISOString(),
      patient: {
        id: patient.id,
        fullName: patient.fullName,
        email: patient.email,
        patientReferenceId: patient.patientReferenceId || ref,
        accountStatus: patient.accountStatus as AccountStatus,
      },
    };
  }

  await db.insert(qrVerificationEvents).values({
    credentialId: null,
    patientId: patient.id,
    verifiedByUserId: params.verifiedByUserId,
    method: 'MANUAL_ID',
    outcome: 'VALID',
    note: `Manual Patient ID verified (${ref})`,
  });

  const appts = await getPatientAppointments(patient.id);
  return {
    valid: true,
    status: 'VALID',
    method: 'MANUAL_ID',
    message: `Patient identity verified by reference ID (${ref}).`,
    verifiedAt: now.toISOString(),
    patient: {
      id: patient.id,
      fullName: patient.fullName,
      email: patient.email,
      patientReferenceId: patient.patientReferenceId || ref,
      accountStatus: patient.accountStatus as AccountStatus,
    },
    appointments: appts,
  };
}

export async function listRecentVerificationEvents(
  limit = 25,
): Promise<QrVerificationEventDTO[]> {
  const [events, allUsers] = await Promise.all([
    db
      .select()
      .from(qrVerificationEvents)
      .orderBy(desc(qrVerificationEvents.createdAt))
      .limit(limit),
    db
      .select({
        id: users.id,
        fullName: users.fullName,
        patientReferenceId: users.patientReferenceId,
      })
      .from(users),
  ]);

  const userMap = new Map(allUsers.map((u) => [u.id, u]));
  return events.map((ev) => {
    const pat = ev.patientId ? userMap.get(ev.patientId) : null;
    const verifier = userMap.get(ev.verifiedByUserId);
    return {
      id: ev.id,
      patientName: pat?.fullName ?? null,
      patientReferenceId: pat?.patientReferenceId ?? null,
      verifiedByName: verifier?.fullName ?? 'Reception',
      method: ev.method as 'QR_SCAN' | 'MANUAL_ID',
      outcome: ev.outcome as QrVerificationEventDTO['outcome'],
      note: ev.note,
      createdAt: ev.createdAt.toISOString(),
    };
  });
}
