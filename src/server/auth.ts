import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import type { AccountStatus, UserDTO, UserRole } from '../shared/types.ts';
import { getSessionSecret } from './config.ts';

export const SESSION_COOKIE_NAME = 'tabib_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthRequest extends Request {
  user?: UserDTO;
  authMethod?: 'cookie' | 'bearer' | 'firebase';
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

interface SessionPayload {
  sub: string;
  email: string;
  role: UserRole;
  exp: number;
}

export function signSessionToken(user: UserDTO): string {
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(body)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.sub || !parsed.email || !parsed.role || typeof parsed.exp !== 'number') {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setSessionCookie(res: Response, token: string): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

function isSameOriginOrXhr(req: Request): boolean {
  if (req.headers['x-requested-with']) return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (!forwardedHost) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === forwardedHost;
  } catch {
    return false;
  }
}

export function toUserDto(row: typeof users.$inferSelect): UserDTO {
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    role: row.role as UserRole,
    patientReferenceId: row.patientReferenceId || 'TABIB-PAT-PENDING',
    accountStatus: (row.accountStatus as AccountStatus) || 'ACTIVE',
    lastActiveAt: row.lastActiveAt ? row.lastActiveAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

async function touchLastActiveIfStale(row: typeof users.$inferSelect) {
  const now = Date.now();
  if (!row.lastActiveAt || now - row.lastActiveAt.getTime() > 60_000) {
    await db
      .update(users)
      .set({ lastActiveAt: new Date(now) })
      .where(eq(users.id, row.id))
      .catch(() => {});
  }
}

export async function authenticateRequest(req: AuthRequest): Promise<UserDTO | null> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      const sessionPayload = verifySessionToken(token);
      if (sessionPayload) {
        const [userRow] = await db
          .select()
          .from(users)
          .where(eq(users.id, sessionPayload.sub))
          .limit(1);
        if (userRow && userRow.accountStatus === 'ACTIVE') {
          req.authMethod = 'bearer';
          await touchLastActiveIfStale(userRow);
          return toUserDto(userRow);
        }
        return null;
      }

      try {
        const decoded = await adminAuth.verifyIdToken(token);
        if (decoded.email) {
          const [userRow] = await db
            .select()
            .from(users)
            .where(eq(users.email, decoded.email.toLowerCase()))
            .limit(1);
          if (userRow && userRow.accountStatus === 'ACTIVE') {
            if (!userRow.uid) {
              await db
                .update(users)
                .set({ uid: decoded.uid })
                .where(eq(users.id, userRow.id));
            }
            req.authMethod = 'firebase';
            await touchLastActiveIfStale(userRow);
            return toUserDto(userRow);
          }
        }
      } catch {
        // Fall through
      }
    }
  }

  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (cookieToken) {
    const payload = verifySessionToken(cookieToken);
    if (payload) {
      const [userRow] = await db
        .select()
        .from(users)
        .where(eq(users.id, payload.sub))
        .limit(1);
      if (userRow && userRow.accountStatus === 'ACTIVE') {
        req.authMethod = 'cookie';
        await touchLastActiveIfStale(userRow);
        return toUserDto(userRow);
      }
    }
  }

  return null;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await authenticateRequest(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    if (
      req.authMethod === 'cookie' &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
      !isSameOriginOrXhr(req)
    ) {
      res.status(403).json({ error: 'Forbidden: Invalid request origin.' });
      return;
    }
    req.user = user;
    next();
  } catch (error) {
    console.error('Authentication check failed:', error);
    res.status(500).json({ error: 'Authentication service failed.' });
  }
};

export const requireRole = (role: UserRole) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (req.user.role !== role) {
      res.status(403).json({ error: `Forbidden: ${role} access required.` });
      return;
    }
    next();
  };
};
