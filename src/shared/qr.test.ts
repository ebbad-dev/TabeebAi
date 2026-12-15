import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateQrCredentialState, formatQrPayload, parseQrScanInput } from './qr.ts';

test('formatQrPayload and parseQrScanInput roundtrip opaque token without PII', () => {
  const token = 'AbCdEfGhIjKlMnOpQrStUvWxYz123456';
  const payload = formatQrPayload(token);
  assert.equal(payload, `tabib-qr:v1:${token}`);

  const parsed = parseQrScanInput(payload);
  assert.deepEqual(parsed, { kind: 'TOKEN', token });
});

test('parseQrScanInput recognizes patient reference IDs case-insensitively', () => {
  const parsed = parseQrScanInput('  tabib-pat-841bh1  ');
  assert.deepEqual(parsed, { kind: 'PATIENT_REF', patientReferenceId: 'TABIB-PAT-841BH1' });
});

test('parseQrScanInput rejects malformed or dangerous payloads', () => {
  assert.deepEqual(parseQrScanInput(''), { kind: 'INVALID' });
  assert.deepEqual(parseQrScanInput('tabib-qr:v1:short'), { kind: 'INVALID' });
  assert.deepEqual(parseQrScanInput('<script>alert(1)</script>'), { kind: 'INVALID' });
});

test('evaluateQrCredentialState distinguishes VALID, REVOKED, REPLAYED, EXPIRED, INACTIVE, INVALID', () => {
  const now = new Date('2026-12-15T09:05:00.000Z');
  const future = new Date('2026-12-15T09:15:00.000Z');
  const past = new Date('2026-12-15T09:00:00.000Z');

  assert.equal(
    evaluateQrCredentialState({
      exists: false,
      revokedAt: null,
      usedAt: null,
      expiresAt: future,
      accountStatus: 'ACTIVE',
      now,
    }),
    'INVALID',
  );

  assert.equal(
    evaluateQrCredentialState({
      exists: true,
      revokedAt: past,
      usedAt: null,
      expiresAt: future,
      accountStatus: 'ACTIVE',
      now,
    }),
    'REVOKED',
  );

  assert.equal(
    evaluateQrCredentialState({
      exists: true,
      revokedAt: null,
      usedAt: past,
      expiresAt: future,
      accountStatus: 'ACTIVE',
      now,
    }),
    'REPLAYED',
  );

  assert.equal(
    evaluateQrCredentialState({
      exists: true,
      revokedAt: null,
      usedAt: null,
      expiresAt: past,
      accountStatus: 'ACTIVE',
      now,
    }),
    'EXPIRED',
  );

  assert.equal(
    evaluateQrCredentialState({
      exists: true,
      revokedAt: null,
      usedAt: null,
      expiresAt: future,
      accountStatus: 'INACTIVE',
      now,
    }),
    'INACTIVE',
  );

  assert.equal(
    evaluateQrCredentialState({
      exists: true,
      revokedAt: null,
      usedAt: null,
      expiresAt: future,
      accountStatus: 'ACTIVE',
      now,
    }),
    'VALID',
  );
});
