import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import express from 'express';
import { eq } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import { users } from './src/db/schema.ts';
import {
  createAdminUser,
  getAdminUserById,
  listAdminUsers,
  resetAdminUserPassword,
  updateAdminUser,
} from './src/server/adminUserService.ts';
import { getAiDiagnostics } from './src/server/aiProvider.ts';
import {
  authenticateRequest,
  clearSessionCookie,
  requireAuth,
  requireRole,
  setSessionCookie,
  signSessionToken,
  toUserDto,
  verifyPassword,
  type AuthRequest,
} from './src/server/auth.ts';
import { getOrCreatePatientConversation, getPatientChatHistory, processPatientChatMessage } from './src/server/chatOrchestrator.ts';
import {
  getAllowedCorsOrigins,
  getClinicNowIso,
  getClinicTimezone,
  getRetellConfig,
} from './src/server/config.ts';
import {
  issuePatientQrPass,
  listRecentVerificationEvents,
  verifyManualPatientReference,
  verifyQrOrManualPatient,
} from './src/server/qrService.ts';
import { executeRetellToolCall } from './src/server/retellService.ts';
import {
  confirmPendingAction,
  createBookingProposal,
  createCancellationProposal,
  createRescheduleProposal,
  getActivePendingActionForPatient,
  getDoctorAvailability,
  getPatientAppointments,
  getPendingActionsCountForPatient,
  getReceptionAppointments,
  getReceptionChangeHistory,
  listDoctors,
  markAppointmentCheckedIn,
  rejectPendingAction,
} from './src/server/schedulingService.ts';
import { ensureSeeded, resetDemoData } from './src/server/seedService.ts';
import { formatFullDateFromIso, toKarachiParts } from './src/shared/clinic.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env['PORT'] || 3000);

app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// CORS support for Vercel frontend -> Render backend split deployments
app.use((req, res, next) => {
  const origin = req.headers.origin?.replace(/\/+$/, '');
  if (origin) {
    const allowed = getAllowedCorsOrigins();
    const isAllowed =
      allowed.includes(origin) ||
      /^https:\/\/tabeebaireceptionist(-[a-z0-9]+)?\.vercel\.app$/i.test(origin) ||
      /^http:\/\/localhost:\d+$/.test(origin);
    if (isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With',
      );
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    }
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// Health endpoint (does not eagerly probe DB on startup)
app.get('/health', async (_req, res) => {
  const clinicNowIso = getClinicNowIso();
  const clinicParts = toKarachiParts(clinicNowIso);
  res.json({
    status: 'ok',
    service: 'tabib-ai',
    clinic: 'ShifaCare Family Clinic',
    timezone: getClinicTimezone(),
    clinicNowIso,
    clinicDateLabel: formatFullDateFromIso(clinicParts.isoDate),
  });
});

// Ensure demo seed data exists on first API call
app.use('/api', async (_req, res, next) => {
  try {
    await ensureSeeded();
    next();
  } catch (error) {
    console.error('Database seed/init failed:', error);
    res.status(500).json({ error: 'Database initialization failed. Please try again.' });
  }
});

// Public clinic metadata (boolean diagnostics only, never raw keys)
app.get('/api/meta', (_req, res) => {
  const clinicNowIso = getClinicNowIso();
  const clinicParts = toKarachiParts(clinicNowIso);
  const retell = getRetellConfig();
  res.json({
    clinicName: 'ShifaCare Family Clinic',
    location: 'Islamabad',
    timezone: getClinicTimezone(),
    clinicNowIso,
    clinicDateLabel: formatFullDateFromIso(clinicParts.isoDate),
    aiStatus: {
      ...getAiDiagnostics(),
      retellConfigured: Boolean(retell.apiKey && (retell.agentId || retell.publicKey)),
    },
  });
});

// Auth routes
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid email and password.' });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const [userRow] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (!userRow || !verifyPassword(parsed.data.password, userRow.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (userRow.accountStatus !== 'ACTIVE') {
      res.status(403).json({
        error: 'This account is inactive. Please contact ShifaCare Reception.',
        code: 'ACCOUNT_INACTIVE',
      });
      return;
    }

    const now = new Date();
    await db.update(users).set({ lastActiveAt: now }).where(eq(users.id, userRow.id));

    const userDto = toUserDto({ ...userRow, lastActiveAt: now });
    const token = signSessionToken(userDto);
    setSessionCookie(res, token);

    res.json({
      user: userDto,
      token,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', async (req: AuthRequest, res) => {
  try {
    const user = await authenticateRequest(req);
    res.json({ user: user ?? null });
  } catch (error) {
    console.error('Auth me error:', error);
    res.status(500).json({ error: 'Unable to verify session.' });
  }
});

// Doctors & availability (authenticated)
app.get('/api/doctors', requireAuth, async (_req, res) => {
  try {
    const rows = await listDoctors();
    res.json({ doctors: rows });
  } catch (error) {
    console.error('List doctors error:', error);
    res.status(500).json({ error: 'Unable to load doctors.' });
  }
});

app.get('/api/doctors/:id/availability', requireAuth, async (req, res) => {
  try {
    const doctorId = String(req.params.id);
    const dateParam = typeof req.query['date'] === 'string' ? req.query['date'].trim() : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      res.status(400).json({ error: 'Query parameter date=YYYY-MM-DD is required.' });
      return;
    }

    const availability = await getDoctorAvailability(doctorId, dateParam);
    if (!availability) {
      res.status(404).json({ error: 'Doctor not found.' });
      return;
    }
    res.json(availability);
  } catch (error) {
    console.error('Availability error:', error);
    res.status(500).json({ error: 'Unable to check doctor availability.' });
  }
});

// Patient appointments & pending proposals
app.get('/api/appointments/me', requireAuth, requireRole('PATIENT'), async (req: AuthRequest, res) => {
  try {
    const user = req.user!;
    const [appts, pendingCount, activePending] = await Promise.all([
      getPatientAppointments(user.id),
      getPendingActionsCountForPatient(user.id),
      getActivePendingActionForPatient(user.id),
    ]);
    res.json({
      appointments: appts,
      pendingCount,
      activePendingAction: activePending,
    });
  } catch (error) {
    console.error('Get my appointments error:', error);
    res.status(500).json({ error: 'Unable to load your appointments.' });
  }
});

const proposeSchema = z.discriminatedUnion('actionType', [
  z.object({
    actionType: z.literal('BOOK'),
    doctorId: z.string().uuid(),
    dateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    timeHHMM: z.string().regex(/^\d{2}:\d{2}$/),
  }),
  z.object({
    actionType: z.literal('RESCHEDULE'),
    appointmentId: z.string().uuid(),
    doctorId: z.string().uuid().optional(),
    dateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    timeHHMM: z.string().regex(/^\d{2}:\d{2}$/),
  }),
  z.object({
    actionType: z.literal('CANCEL'),
    appointmentId: z.string().uuid(),
  }),
]);

app.post('/api/appointments/propose', requireAuth, requireRole('PATIENT'), async (req: AuthRequest, res) => {
  try {
    const parsed = proposeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid proposal parameters.' });
      return;
    }
    const user = req.user!;
    const conv = await getOrCreatePatientConversation(user.id);
    const data = parsed.data;

    const result =
      data.actionType === 'BOOK'
        ? await createBookingProposal({
            patientId: user.id,
            conversationId: conv.id,
            doctorId: data.doctorId,
            dateIso: data.dateIso,
            timeHHMM: data.timeHHMM,
          })
        : data.actionType === 'RESCHEDULE'
          ? await createRescheduleProposal({
              patientId: user.id,
              conversationId: conv.id,
              appointmentId: data.appointmentId,
              targetDoctorId: data.doctorId,
              dateIso: data.dateIso,
              timeHHMM: data.timeHHMM,
            })
          : await createCancellationProposal({
              patientId: user.id,
              conversationId: conv.id,
              appointmentId: data.appointmentId,
            });

    if (!result.ok) {
      res.status(result.code === 'FORBIDDEN' ? 403 : 409).json({
        error: result.reason,
        code: result.code,
        alternatives: result.alternatives,
      });
      return;
    }

    res.json({ pendingAction: result.pendingAction });
  } catch (error) {
    console.error('Propose action error:', error);
    res.status(500).json({ error: 'Unable to create appointment proposal.' });
  }
});

// Pending Action confirmation & rejection
app.post('/api/actions/:id/confirm', requireAuth, requireRole('PATIENT'), async (req: AuthRequest, res) => {
  try {
    const actionId = String(req.params.id);
    const result = await confirmPendingAction(actionId, req.user!.id);
    if (!result.ok) {
      res.status(result.httpStatus).json({
        error: result.error,
        code: result.code,
        alternatives: result.alternatives ?? [],
      });
      return;
    }
    res.json({
      appointment: result.appointment,
      pendingAction: result.pendingAction,
      message: result.message,
    });
  } catch (error) {
    console.error('Confirm pending action error:', error);
    res.status(500).json({ error: 'Unable to confirm appointment change.' });
  }
});

app.post('/api/actions/:id/cancel', requireAuth, requireRole('PATIENT'), async (req: AuthRequest, res) => {
  try {
    const actionId = String(req.params.id);
    const result = await rejectPendingAction(actionId, req.user!.id);
    if (!result.ok) {
      res.status(result.httpStatus).json({ error: result.error });
      return;
    }
    res.json({ pendingAction: result.pendingAction });
  } catch (error) {
    console.error('Cancel pending action error:', error);
    res.status(500).json({ error: 'Unable to cancel pending action.' });
  }
});

// AI Chat routes
const chatSchema = z.object({
  message: z.string().trim().min(1).max(1000),
});

app.get('/api/chat/history', requireAuth, requireRole('PATIENT'), async (req: AuthRequest, res) => {
  try {
    const history = await getPatientChatHistory(req.user!.id);
    res.json(history);
  } catch (error) {
    console.error('Chat history error:', error);
    res.status(500).json({ error: 'Unable to load conversation history.' });
  }
});

app.post('/api/chat', requireAuth, requireRole('PATIENT'), async (req: AuthRequest, res) => {
  try {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid message.' });
      return;
    }
    const response = await processPatientChatMessage(req.user!, parsed.data.message);
    res.json(response);
  } catch (error) {
    console.error('Chat processing error:', error);
    res.status(500).json({ error: 'Unable to process your message right now.' });
  }
});

// Reception routes
app.get('/api/reception/appointments', requireAuth, requireRole('RECEPTION'), async (req, res) => {
  try {
    const doctorId = typeof req.query['doctorId'] === 'string' ? req.query['doctorId'] : undefined;
    const dateIso = typeof req.query['date'] === 'string' ? req.query['date'] : undefined;
    const status = typeof req.query['status'] === 'string' ? req.query['status'] : undefined;
    const search = typeof req.query['search'] === 'string' ? req.query['search'] : undefined;

    const data = await getReceptionAppointments({ doctorId, dateIso, status, search });
    res.json(data);
  } catch (error) {
    console.error('Reception appointments error:', error);
    res.status(500).json({ error: 'Unable to load clinic appointments.' });
  }
});

app.get('/api/reception/history', requireAuth, requireRole('RECEPTION'), async (_req, res) => {
  try {
    const history = await getReceptionChangeHistory();
    res.json({ history });
  } catch (error) {
    console.error('Reception history error:', error);
    res.status(500).json({ error: 'Unable to load appointment change history.' });
  }
});

app.post('/api/reception/reset', requireAuth, requireRole('RECEPTION'), async (_req, res) => {
  try {
    const result = await resetDemoData();
    res.json({
      ok: true,
      message: 'Demonstration data has been reset to the official seed appointments.',
      ...result,
    });
  } catch (error) {
    console.error('Reset demo data error:', error);
    res.status(500).json({ error: 'Unable to reset demonstration data.' });
  }
});

// Patient QR Digital Identity routes
app.get('/api/patient/qr', requireAuth, requireRole('PATIENT'), async (req: AuthRequest, res) => {
  try {
    const result = await issuePatientQrPass(req.user!.id);
    if (!result.ok) {
      res.status(result.httpStatus).json({ error: result.error });
      return;
    }
    res.json({ pass: result.pass });
  } catch (error) {
    console.error('Patient QR issue error:', error);
    res.status(500).json({ error: 'Unable to generate your digital QR pass.' });
  }
});

app.post('/api/patient/qr/refresh', requireAuth, requireRole('PATIENT'), async (req: AuthRequest, res) => {
  try {
    const result = await issuePatientQrPass(req.user!.id);
    if (!result.ok) {
      res.status(result.httpStatus).json({ error: result.error });
      return;
    }
    res.json({ pass: result.pass });
  } catch (error) {
    console.error('Patient QR refresh error:', error);
    res.status(500).json({ error: 'Unable to refresh your digital QR pass.' });
  }
});

// Reception QR Verification & Check-In routes
const qrScanSchema = z.object({
  rawInput: z.string().trim().min(1).max(512).optional(),
  qrPayload: z.string().trim().min(1).max(512).optional(),
  payload: z.string().trim().min(1).max(512).optional(),
});

app.post('/api/reception/qr/verify', requireAuth, requireRole('RECEPTION'), async (req: AuthRequest, res) => {
  try {
    const parsed = qrScanSchema.safeParse(req.body);
    const raw = parsed.success
      ? parsed.data.rawInput || parsed.data.qrPayload || parsed.data.payload || ''
      : '';
    if (!raw) {
      res.status(400).json({ error: 'Please provide a QR payload or Patient ID to verify.' });
      return;
    }
    const result = await verifyQrOrManualPatient({
      rawInput: raw,
      verifiedByUserId: req.user!.id,
    });
    res.json(result);
  } catch (error) {
    console.error('Reception QR verify error:', error);
    res.status(500).json({ error: 'Unable to verify patient QR credential.' });
  }
});

const manualVerifySchema = z.object({
  patientReferenceId: z.string().trim().min(4).max(64),
});

app.post('/api/reception/qr/manual', requireAuth, requireRole('RECEPTION'), async (req: AuthRequest, res) => {
  try {
    const parsed = manualVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid Patient Reference ID (e.g. TABIB-PAT-XXXXXX).' });
      return;
    }
    const result = await verifyManualPatientReference({
      patientReferenceId: parsed.data.patientReferenceId,
      verifiedByUserId: req.user!.id,
    });
    res.json(result);
  } catch (error) {
    console.error('Manual patient lookup error:', error);
    res.status(500).json({ error: 'Unable to look up patient reference ID.' });
  }
});

app.get('/api/reception/qr/events', requireAuth, requireRole('RECEPTION'), async (_req, res) => {
  try {
    const events = await listRecentVerificationEvents(25);
    res.json({ events });
  } catch (error) {
    console.error('QR events error:', error);
    res.status(500).json({ error: 'Unable to load verification log.' });
  }
});

app.post('/api/reception/appointments/:id/check-in', requireAuth, requireRole('RECEPTION'), async (req: AuthRequest, res) => {
  try {
    const appointmentId = String(req.params.id);
    const result = await markAppointmentCheckedIn({
      appointmentId,
      receptionUserId: req.user!.id,
    });
    if (!result.ok) {
      res.status(result.httpStatus).json({ error: result.error });
      return;
    }
    res.json({ appointment: result.appointment });
  } catch (error) {
    console.error('Check-in error:', error);
    res.status(500).json({ error: 'Unable to mark appointment as checked in.' });
  }
});

// Reception Admin User Management routes
app.get('/api/admin/users', requireAuth, requireRole('RECEPTION'), async (req, res) => {
  try {
    const search = typeof req.query['search'] === 'string' ? req.query['search'] : undefined;
    const role = typeof req.query['role'] === 'string' ? req.query['role'] : undefined;
    const status = typeof req.query['status'] === 'string' ? req.query['status'] : undefined;
    const list = await listAdminUsers({ search, role, status });
    res.json({ users: list });
  } catch (error) {
    console.error('List admin users error:', error);
    res.status(500).json({ error: 'Unable to load clinic user accounts.' });
  }
});

app.get('/api/admin/users/:id', requireAuth, requireRole('RECEPTION'), async (req, res) => {
  try {
    const user = await getAdminUserById(String(req.params.id));
    if (!user) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    res.json({ user });
  } catch (error) {
    console.error('Get admin user error:', error);
    res.status(500).json({ error: 'Unable to load user details.' });
  }
});

const createUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  role: z.enum(['PATIENT', 'RECEPTION']),
  accountStatus: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
});

app.post('/api/admin/users', requireAuth, requireRole('RECEPTION'), async (req, res) => {
  try {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Provide a valid full name, email, role, and password (min 8 characters).',
      });
      return;
    }
    const result = await createAdminUser(parsed.data);
    if (!result.ok) {
      res.status(result.httpStatus).json({ error: result.error });
      return;
    }
    res.status(201).json({ user: result.user });
  } catch (error) {
    console.error('Create admin user error:', error);
    res.status(500).json({ error: 'Unable to create user account.' });
  }
});

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  role: z.enum(['PATIENT', 'RECEPTION']).optional(),
  accountStatus: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

app.patch('/api/admin/users/:id', requireAuth, requireRole('RECEPTION'), async (req: AuthRequest, res) => {
  try {
    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid user update fields.' });
      return;
    }
    const result = await updateAdminUser({
      userId: String(req.params.id),
      actorUserId: req.user!.id,
      ...parsed.data,
    });
    if (!result.ok) {
      res.status(result.httpStatus).json({ error: result.error });
      return;
    }
    res.json({ user: result.user });
  } catch (error) {
    console.error('Update admin user error:', error);
    res.status(500).json({ error: 'Unable to update user account.' });
  }
});

const statusSchema = z.object({
  accountStatus: z.enum(['ACTIVE', 'INACTIVE']),
});

app.patch('/api/admin/users/:id/status', requireAuth, requireRole('RECEPTION'), async (req: AuthRequest, res) => {
  try {
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid account status.' });
      return;
    }
    const result = await updateAdminUser({
      userId: String(req.params.id),
      actorUserId: req.user!.id,
      accountStatus: parsed.data.accountStatus,
    });
    if (!result.ok) {
      res.status(result.httpStatus).json({ error: result.error });
      return;
    }
    res.json({ user: result.user });
  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({ error: 'Unable to update account status.' });
  }
});

const resetPasswordSchema = z.object({
  newPassword: z.string().min(8).max(128),
});

app.post('/api/admin/users/:id/reset-password', requireAuth, requireRole('RECEPTION'), async (req, res) => {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }
    const result = await resetAdminUserPassword({
      userId: String(req.params.id),
      newPassword: parsed.data.newPassword,
    });
    if (!result.ok) {
      res.status(result.httpStatus).json({ error: result.error });
      return;
    }
    res.json({ ok: true, message: result.message });
  } catch (error) {
    console.error('Reset user password error:', error);
    res.status(500).json({ error: 'Unable to reset user password.' });
  }
});

// Optional Retell voice status & authenticated session endpoint
async function resolveRetellAgentId(apiKey: string, configuredAgentId: string): Promise<string> {
  if (configuredAgentId) return configuredAgentId;
  try {
    const listRes = await fetch('https://api.retellai.com/list-agents', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!listRes.ok) return '';
    const agents = (await listRes.json()) as { agent_id?: string }[];
    return agents[0]?.agent_id || '';
  } catch {
    return '';
  }
}

app.get('/api/voice/config', requireAuth, (_req, res) => {
  const cfg = getRetellConfig();
  res.json({
    configured: Boolean(cfg.apiKey && (cfg.agentId || cfg.publicKey)),
    agentReady: Boolean(cfg.apiKey && cfg.agentId),
  });
});

app.post('/api/voice/session', requireAuth, requireRole('PATIENT'), async (req: AuthRequest, res) => {
  const cfg = getRetellConfig();
  if (!cfg.apiKey) {
    res.status(503).json({
      error: 'Retell AI voice credentials are not configured in this environment.',
      configured: false,
    });
    return;
  }

  try {
    const agentId = await resolveRetellAgentId(cfg.apiKey, cfg.agentId);
    if (!agentId) {
      res.status(503).json({
        error: 'Retell AI agent ID is missing. Set RETELL_AGENT_ID in your backend environment.',
        configured: false,
      });
      return;
    }

    const retellRes = await fetch('https://api.retellai.com/v2/create-web-call', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        agent_id: agentId,
        metadata: {
          patientId: req.user!.id,
          patientName: req.user!.fullName,
          patientReferenceId: req.user!.patientReferenceId,
        },
      }),
    });

    if (!retellRes.ok) {
      res.status(502).json({ error: 'Failed to create voice session with Retell AI.' });
      return;
    }

    const payload = (await retellRes.json()) as { access_token?: string; call_id?: string };
    res.json({
      configured: true,
      accessToken: payload.access_token,
      callId: payload.call_id,
    });
  } catch (error) {
    console.error('Retell session error:', error);
    res.status(500).json({ error: 'Unable to start voice session.' });
  }
});

app.post('/api/webhooks/retell', async (req, res) => {
  const cfg = getRetellConfig();
  const signature = req.headers['x-retell-signature'] as string | undefined;
  const secret = cfg.webhookSecret || cfg.apiKey;
  if (!secret) {
    res.status(503).json({ error: 'Retell webhook is not configured.' });
    return;
  }

  if (cfg.webhookSecret) {
    if (!signature) {
      res.status(401).json({ error: 'Missing webhook signature.' });
      return;
    }
    const expected = crypto
      .createHmac('sha256', cfg.webhookSecret)
      .update(JSON.stringify(req.body || {}))
      .digest('hex');
    if (signature !== expected) {
      res.status(401).json({ error: 'Webhook signature mismatch.' });
      return;
    }
  }

  try {
    const body = req.body as Record<string, unknown>;
    if (body && (body['name'] || body['tool_name'])) {
      const toolResult = await executeRetellToolCall(body);
      res.json(toolResult);
      return;
    }
    res.json({ received: true });
  } catch (error) {
    console.error('Retell webhook tool error:', error);
    res.status(500).json({ result: 'Unable to execute voice scheduling action right now.' });
  }
});

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production' && fs.existsSync(path.resolve('dist/index.html'));

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve('dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tabib AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
