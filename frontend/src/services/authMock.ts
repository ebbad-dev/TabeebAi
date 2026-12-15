import type { LoginResponse, User } from '../types/auth';

// Development mock — replace with real backend when Ebbad's API is ready.
// These credentials match the demo accounts in PRD.md.

const DEMO_USERS: Record<string, User & { password: string }> = {
  'reception@shifacare.example': {
    id: 'mock-reception-01',
    email: 'reception@shifacare.example',
    name: 'Clinic Admin',
    role: 'RECEPTION',
    password: 'Demo123!',
  },
  'bilal@shifacare.example': {
    id: 'mock-patient-01',
    email: 'bilal@shifacare.example',
    name: 'Bilal Hassan',
    role: 'PATIENT',
    password: 'Demo123!',
  },
  'usama@shifacare.example': {
    id: 'mock-patient-02',
    email: 'usama@shifacare.example',
    name: 'Usama Tariq',
    role: 'PATIENT',
    password: 'Demo123!',
  },
  'rabia@shifacare.example': {
    id: 'mock-patient-03',
    email: 'rabia@shifacare.example',
    name: 'Rabia Anwar',
    role: 'PATIENT',
    password: 'Demo123!',
  },
  'hira@shifacare.example': {
    id: 'mock-patient-04',
    email: 'hira@shifacare.example',
    name: 'Hira Siddiqui',
    role: 'PATIENT',
    password: 'Demo123!',
  },
};

const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export const mockAuth = {
  login: async (email: string, password: string): Promise<LoginResponse> => {
    await delay(600);
    const account = DEMO_USERS[email.toLowerCase()];
    if (!account || account.password !== password) {
      const err = new Error('Invalid email or password') as Error & { status: number; detail: string };
      err.status = 401;
      err.detail = 'Invalid email or password';
      throw err;
    }
    const { password: _pw, ...user } = account;
    void _pw;
    const token = `mock-jwt-${user.id}`;
    return { access_token: token, token_type: 'bearer', user };
  },
  me: async (token: string): Promise<User> => {
    await delay(200);
    const userId = token.replace('mock-jwt-', '');
    const found = Object.values(DEMO_USERS).find((u) => u.id === userId);
    if (!found) throw { status: 401, detail: 'Invalid token' };
    const { password: _pw, ...u } = found;
    void _pw;
    return u;
  },
};
