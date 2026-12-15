import type {
  AccountStatus,
  AdminUserDTO,
  AppointmentDTO,
  ChangeLogDTO,
  ChatMessageDTO,
  ChatResponseDTO,
  ClinicMetaDTO,
  DoctorDTO,
  PendingActionDTO,
  QrPassDTO,
  QrVerificationEventDTO,
  QrVerificationResultDTO,
  SlotAvailabilityDTO,
  UserDTO,
  UserRole,
} from '../shared/types';

// Optional split-host base URL (e.g. Vercel -> Render); empty string uses same-origin /api
const API_BASE = ((import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

// In-memory session token fallback (cookie is primary HttpOnly store; never persisted to localStorage)
let inMemoryToken: string | null = null;

export function setInMemoryToken(token: string | null): void {
  inMemoryToken = token;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  data?: unknown;

  constructor(message: string, status: number, code?: string, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'XMLHttpRequest');
  }
  if (inMemoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const fullUrl = API_BASE && url.startsWith('/') ? `${API_BASE}${url}` : url;
  const res = await fetch(fullUrl, {
    ...init,
    credentials: 'include',
    headers,
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = { error: text };
    }
  }

  if (!res.ok) {
    const msg =
      typeof parsed['error'] === 'string'
        ? parsed['error']
        : `Request failed with status ${res.status}`;
    const code = typeof parsed['code'] === 'string' ? parsed['code'] : undefined;
    throw new ApiError(msg, res.status, code, parsed);
  }

  return parsed as T;
}

export const api = {
  getMeta: () => apiFetch<ClinicMetaDTO>('/api/meta'),

  login: async (email: string, password: string) => {
    const data = await apiFetch<{ user: UserDTO; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setInMemoryToken(data.token);
    return data.user;
  },

  logout: async () => {
    try {
      await apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    } finally {
      setInMemoryToken(null);
    }
  },

  me: () => apiFetch<{ user: UserDTO | null }>('/api/auth/me'),

  listDoctors: () => apiFetch<{ doctors: DoctorDTO[] }>('/api/doctors'),

  getDoctorAvailability: (doctorId: string, dateIso: string) =>
    apiFetch<SlotAvailabilityDTO>(
      `/api/doctors/${encodeURIComponent(doctorId)}/availability?date=${encodeURIComponent(dateIso)}`,
    ),

  getMyAppointments: () =>
    apiFetch<{
      appointments: AppointmentDTO[];
      pendingCount: number;
      activePendingAction: PendingActionDTO | null;
    }>('/api/appointments/me'),

  proposeBooking: (doctorId: string, dateIso: string, timeHHMM: string) =>
    apiFetch<{ pendingAction: PendingActionDTO }>('/api/appointments/propose', {
      method: 'POST',
      body: JSON.stringify({ actionType: 'BOOK', doctorId, dateIso, timeHHMM }),
    }),

  proposeReschedule: (
    appointmentId: string,
    dateIso: string,
    timeHHMM: string,
    doctorId?: string,
  ) =>
    apiFetch<{ pendingAction: PendingActionDTO }>('/api/appointments/propose', {
      method: 'POST',
      body: JSON.stringify({
        actionType: 'RESCHEDULE',
        appointmentId,
        doctorId,
        dateIso,
        timeHHMM,
      }),
    }),

  proposeCancellation: (appointmentId: string) =>
    apiFetch<{ pendingAction: PendingActionDTO }>('/api/appointments/propose', {
      method: 'POST',
      body: JSON.stringify({ actionType: 'CANCEL', appointmentId }),
    }),

  confirmPendingAction: (actionId: string) =>
    apiFetch<{
      appointment: AppointmentDTO;
      pendingAction: PendingActionDTO;
      message: string;
    }>(`/api/actions/${encodeURIComponent(actionId)}/confirm`, {
      method: 'POST',
    }),

  cancelPendingAction: (actionId: string) =>
    apiFetch<{ pendingAction: PendingActionDTO }>(
      `/api/actions/${encodeURIComponent(actionId)}/cancel`,
      { method: 'POST' },
    ),

  getChatHistory: () =>
    apiFetch<{
      conversationId: string;
      messages: ChatMessageDTO[];
      activePendingAction: PendingActionDTO | null;
    }>('/api/chat/history'),

  sendChatMessage: (message: string) =>
    apiFetch<ChatResponseDTO>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  // Patient QR Digital Identity
  getMyQrPass: () => apiFetch<{ pass: QrPassDTO }>('/api/patient/qr'),
  refreshMyQrPass: () =>
    apiFetch<{ pass: QrPassDTO }>('/api/patient/qr/refresh', { method: 'POST' }),

  // Reception Appointments & Check-in
  getReceptionAppointments: (params?: {
    doctorId?: string;
    date?: string;
    status?: string;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.doctorId && params.doctorId !== 'all') qs.set('doctorId', params.doctorId);
    if (params?.date && params.date !== 'all') qs.set('date', params.date);
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<{
      appointments: AppointmentDTO[];
      summary: {
        total: number;
        booked: number;
        cancelled: number;
        completed: number;
        doctorsCount: number;
      };
    }>(`/api/reception/appointments${suffix}`);
  },

  markAppointmentCheckedIn: (appointmentId: string) =>
    apiFetch<{ appointment: AppointmentDTO }>(
      `/api/reception/appointments/${encodeURIComponent(appointmentId)}/check-in`,
      { method: 'POST' },
    ),

  getReceptionHistory: () => apiFetch<{ history: ChangeLogDTO[] }>('/api/reception/history'),

  resetDemoData: () =>
    apiFetch<{ ok: boolean; message: string; restoredAppointments: number }>(
      '/api/reception/reset',
      { method: 'POST' },
    ),

  // Reception QR Verification
  verifyQrScan: (rawInput: string) =>
    apiFetch<QrVerificationResultDTO>('/api/reception/qr/verify', {
      method: 'POST',
      body: JSON.stringify({ rawInput }),
    }),

  verifyManualPatientRef: (patientReferenceId: string) =>
    apiFetch<QrVerificationResultDTO>('/api/reception/qr/manual', {
      method: 'POST',
      body: JSON.stringify({ patientReferenceId }),
    }),

  getQrVerificationEvents: () =>
    apiFetch<{ events: QrVerificationEventDTO[] }>('/api/reception/qr/events'),

  // Reception Admin User Management
  listAdminUsers: (params?: { search?: string; role?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.role && params.role !== 'ALL') qs.set('role', params.role);
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<{ users: AdminUserDTO[] }>(`/api/admin/users${suffix}`);
  },

  getAdminUser: (userId: string) =>
    apiFetch<{ user: AdminUserDTO }>(`/api/admin/users/${encodeURIComponent(userId)}`),

  createAdminUser: (payload: {
    fullName: string;
    email: string;
    password: string;
    role: UserRole;
    accountStatus: AccountStatus;
  }) =>
    apiFetch<{ user: AdminUserDTO }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminUser: (
    userId: string,
    payload: {
      fullName?: string;
      role?: UserRole;
      accountStatus?: AccountStatus;
    },
  ) =>
    apiFetch<{ user: AdminUserDTO }>(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  setAdminUserStatus: (userId: string, accountStatus: AccountStatus) =>
    apiFetch<{ user: AdminUserDTO }>(
      `/api/admin/users/${encodeURIComponent(userId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ accountStatus }),
      },
    ),

  resetAdminUserPassword: (userId: string, newPassword: string) =>
    apiFetch<{ ok: boolean; message: string }>(
      `/api/admin/users/${encodeURIComponent(userId)}/reset-password`,
      {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      },
    ),

  // Voice Assistant (Retell AI)
  getVoiceConfig: () =>
    apiFetch<{ configured: boolean; agentReady: boolean }>('/api/voice/config'),

  createVoiceSession: () =>
    apiFetch<{ configured: boolean; accessToken: string; callId: string }>(
      '/api/voice/session',
      { method: 'POST' },
    ),
};
