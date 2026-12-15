import { asc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { appointments, users } from '../db/schema.ts';
import type { AccountStatus, AdminUserDTO, UserRole } from '../shared/types.ts';
import { hashPassword, toUserDto } from './auth.ts';
import { SEED_EMAILS, generatePatientReferenceId } from './seedService.ts';

export async function listAdminUsers(filters?: {
  search?: string;
  role?: string;
  status?: string;
}): Promise<AdminUserDTO[]> {
  const [userRows, apptRows] = await Promise.all([
    db.select().from(users).orderBy(asc(users.createdAt)),
    db
      .select({
        patientId: appointments.patientId,
        status: appointments.status,
      })
      .from(appointments),
  ]);

  const counts = new Map<string, { booked: number; total: number }>();
  for (const row of apptRows) {
    const prev = counts.get(row.patientId) ?? { booked: 0, total: 0 };
    prev.total += 1;
    if (row.status === 'BOOKED') prev.booked += 1;
    counts.set(row.patientId, prev);
  }

  const mapped: AdminUserDTO[] = userRows.map((u) => {
    const dto = toUserDto(u);
    const stat = counts.get(u.id) ?? { booked: 0, total: 0 };
    return {
      ...dto,
      bookedAppointmentsCount: stat.booked,
      totalAppointmentsCount: stat.total,
      isSeedAccount: SEED_EMAILS.has(u.email.toLowerCase()),
    };
  });

  const q = filters?.search?.trim().toLowerCase() || '';
  return mapped.filter((u) => {
    if (filters?.role && filters.role !== 'ALL' && u.role !== filters.role) return false;
    if (filters?.status && filters.status !== 'ALL' && u.accountStatus !== filters.status) {
      return false;
    }
    if (q) {
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.patientReferenceId.toLowerCase().includes(q)
      );
    }
    return true;
  });
}

export async function getAdminUserById(userId: string): Promise<AdminUserDTO | null> {
  const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!row) return null;

  const userAppts = await db
    .select({ status: appointments.status })
    .from(appointments)
    .where(eq(appointments.patientId, row.id));

  return {
    ...toUserDto(row),
    bookedAppointmentsCount: userAppts.filter((a) => a.status === 'BOOKED').length,
    totalAppointmentsCount: userAppts.length,
    isSeedAccount: SEED_EMAILS.has(row.email.toLowerCase()),
  };
}

export async function createAdminUser(params: {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  accountStatus: AccountStatus;
}): Promise<
  | { ok: true; user: AdminUserDTO }
  | { ok: false; httpStatus: 400 | 409; error: string }
> {
  const email = params.email.trim().toLowerCase();
  const fullName = params.fullName.trim();

  if (fullName.length < 2) {
    return { ok: false, httpStatus: 400, error: 'Full name must be at least 2 characters.' };
  }
  if (params.password.length < 8) {
    return { ok: false, httpStatus: 400, error: 'Password must be at least 8 characters long.' };
  }

  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing.length > 0) {
    return { ok: false, httpStatus: 409, error: 'An account with this email already exists.' };
  }

  const [created] = await db
    .insert(users)
    .values({
      email,
      fullName,
      role: params.role,
      patientReferenceId: generatePatientReferenceId(),
      accountStatus: params.accountStatus,
      passwordHash: hashPassword(params.password),
    })
    .returning();

  return {
    ok: true,
    user: {
      ...toUserDto(created),
      bookedAppointmentsCount: 0,
      totalAppointmentsCount: 0,
      isSeedAccount: false,
    },
  };
}

export async function updateAdminUser(params: {
  userId: string;
  actorUserId: string;
  fullName?: string;
  role?: UserRole;
  accountStatus?: AccountStatus;
}): Promise<
  | { ok: true; user: AdminUserDTO }
  | { ok: false; httpStatus: 400 | 403 | 404; error: string }
> {
  const [target] = await db.select().from(users).where(eq(users.id, params.userId)).limit(1);
  if (!target) {
    return { ok: false, httpStatus: 404, error: 'User account not found.' };
  }

  const isSelf = target.id === params.actorUserId;
  const isSeed = SEED_EMAILS.has(target.email.toLowerCase());

  if (isSelf && params.accountStatus === 'INACTIVE') {
    return { ok: false, httpStatus: 400, error: 'You cannot deactivate your own active reception account.' };
  }
  if (isSelf && params.role && params.role !== 'RECEPTION') {
    return { ok: false, httpStatus: 400, error: 'You cannot remove your own Reception role.' };
  }
  if (isSeed && params.role && params.role !== target.role) {
    return {
      ok: false,
      httpStatus: 403,
      error: 'Mandatory clinic demo accounts cannot change their assigned role.',
    };
  }
  if (target.email.toLowerCase() === 'reception@shifacare.example' && params.accountStatus === 'INACTIVE') {
    return {
      ok: false,
      httpStatus: 403,
      error: 'The primary ShifaCare Reception admin account cannot be deactivated.',
    };
  }

  const nextName = params.fullName !== undefined ? params.fullName.trim() : target.fullName;
  if (nextName.length < 2) {
    return { ok: false, httpStatus: 400, error: 'Full name must be at least 2 characters.' };
  }

  const [updated] = await db
    .update(users)
    .set({
      fullName: nextName,
      role: params.role ?? target.role,
      accountStatus: params.accountStatus ?? target.accountStatus,
    })
    .where(eq(users.id, target.id))
    .returning();

  const detail = await getAdminUserById(updated.id);
  return { ok: true, user: detail! };
}

export async function resetAdminUserPassword(params: {
  userId: string;
  newPassword: string;
}): Promise<
  | { ok: true; message: string }
  | { ok: false; httpStatus: 400 | 403 | 404; error: string }
> {
  const [target] = await db.select().from(users).where(eq(users.id, params.userId)).limit(1);
  if (!target) {
    return { ok: false, httpStatus: 404, error: 'User account not found.' };
  }
  if (target.email.toLowerCase() === 'reception@shifacare.example') {
    return {
      ok: false,
      httpStatus: 403,
      error: 'The primary ShifaCare Reception password is protected during demo operation.',
    };
  }
  if (params.newPassword.length < 8) {
    return { ok: false, httpStatus: 400, error: 'New password must be at least 8 characters.' };
  }

  await db
    .update(users)
    .set({ passwordHash: hashPassword(params.newPassword) })
    .where(eq(users.id, target.id));

  return {
    ok: true,
    message: `Password updated securely for ${target.fullName}.`,
  };
}
