export type ParsedQrScan =
  | { kind: 'TOKEN'; token: string }
  | { kind: 'PATIENT_REF'; patientReferenceId: string }
  | { kind: 'INVALID' };

const TOKEN_REGEX = /^[A-Za-z0-9_-]{24,128}$/;
const PATIENT_REF_REGEX = /^TABIB-PAT-[A-Z0-9]{4,12}$/;

/**
 * Generates an opaque, non-PII QR payload string from an opaque token.
 */
export function formatQrPayload(token: string): string {
  return `tabib-qr:v1:${token}`;
}

/**
 * Parses scanned QR text or manual lookup input without trusting arbitrary JSON.
 */
export function parseQrScanInput(rawInput: string | null | undefined): ParsedQrScan {
  if (!rawInput) return { kind: 'INVALID' };
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 512) return { kind: 'INVALID' };

  if (trimmed.startsWith('tabib-qr:v1:')) {
    const token = trimmed.slice('tabib-qr:v1:'.length).trim();
    return TOKEN_REGEX.test(token) ? { kind: 'TOKEN', token } : { kind: 'INVALID' };
  }

  const upper = trimmed.toUpperCase();
  if (PATIENT_REF_REGEX.test(upper)) {
    return { kind: 'PATIENT_REF', patientReferenceId: upper };
  }

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as { token?: unknown; ref?: unknown };
      if (typeof parsed.token === 'string' && TOKEN_REGEX.test(parsed.token.trim())) {
        return { kind: 'TOKEN', token: parsed.token.trim() };
      }
      if (
        typeof parsed.ref === 'string' &&
        PATIENT_REF_REGEX.test(parsed.ref.trim().toUpperCase())
      ) {
        return {
          kind: 'PATIENT_REF',
          patientReferenceId: parsed.ref.trim().toUpperCase(),
        };
      }
    } catch {
      return { kind: 'INVALID' };
    }
  }

  if (TOKEN_REGEX.test(trimmed)) {
    return { kind: 'TOKEN', token: trimmed };
  }

  return { kind: 'INVALID' };
}

/**
 * Evaluates QR credential state transitions cleanly for pure unit testing and server checks.
 */
export function evaluateQrCredentialState(params: {
  exists: boolean;
  revokedAt: Date | null;
  usedAt: Date | null;
  expiresAt: Date | null;
  accountStatus: string | null;
  now?: Date;
}): 'VALID' | 'INVALID' | 'REVOKED' | 'REPLAYED' | 'EXPIRED' | 'INACTIVE' {
  if (!params.exists) return 'INVALID';
  if (params.revokedAt) return 'REVOKED';
  if (params.usedAt) return 'REPLAYED';
  const nowMs = (params.now ?? new Date()).getTime();
  if (!params.expiresAt || params.expiresAt.getTime() <= nowMs) return 'EXPIRED';
  if (params.accountStatus !== 'ACTIVE') return 'INACTIVE';
  return 'VALID';
}
