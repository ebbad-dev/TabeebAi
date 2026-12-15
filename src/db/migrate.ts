import { pool } from './index.ts';

let migrationPromise: Promise<void> | null = null;

/**
 * Idempotent schema upgrade for existing PostgreSQL databases (Supabase/Render/Cloud SQL).
 * Checks information_schema first so read-only/non-owner app roles skip DDL once columns & tables exist.
 */
export async function ensureSchemaMigrated(): Promise<void> {
  if (!migrationPromise) {
    migrationPromise = (async () => {
      const colCheck = await pool.query<{ table_name: string; column_name: string }>(
        `SELECT table_name, column_name
         FROM information_schema.columns
         WHERE table_schema = 'public'
           AND table_name IN ('users', 'appointments', 'qr_credentials', 'qr_verification_events')`,
      );

      const hasCol = (table: string, col: string) =>
        colCheck.rows.some((r) => r.table_name === table && r.column_name === col);

      if (
        !hasCol('users', 'patient_reference_id') ||
        !hasCol('users', 'account_status') ||
        !hasCol('users', 'last_active_at')
      ) {
        await pool.query(`
          ALTER TABLE users
            ADD COLUMN IF NOT EXISTS patient_reference_id text,
            ADD COLUMN IF NOT EXISTS account_status text NOT NULL DEFAULT 'ACTIVE',
            ADD COLUMN IF NOT EXISTS last_active_at timestamptz;
        `);
      }

      if (
        !hasCol('appointments', 'checked_in_at') ||
        !hasCol('appointments', 'checked_in_by_user_id')
      ) {
        await pool.query(`
          ALTER TABLE appointments
            ADD COLUMN IF NOT EXISTS checked_in_at timestamptz,
            ADD COLUMN IF NOT EXISTS checked_in_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL;
        `);
      }

      if (!hasCol('qr_credentials', 'token_hash')) {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS qr_credentials (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            patient_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            token_hash text NOT NULL UNIQUE,
            token_preview text NOT NULL,
            issued_at timestamptz NOT NULL DEFAULT now(),
            expires_at timestamptz NOT NULL,
            used_at timestamptz,
            revoked_at timestamptz
          );
        `);
        await pool.query(`
          CREATE INDEX IF NOT EXISTS idx_qr_credentials_patient
          ON qr_credentials (patient_id, issued_at);
        `);
      }

      if (!hasCol('qr_verification_events', 'outcome')) {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS qr_verification_events (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            credential_id uuid REFERENCES qr_credentials(id) ON DELETE SET NULL,
            patient_id uuid REFERENCES users(id) ON DELETE SET NULL,
            verified_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE SET NULL,
            method text NOT NULL,
            outcome text NOT NULL,
            note text,
            created_at timestamptz NOT NULL DEFAULT now()
          );
        `);
        await pool.query(`
          CREATE INDEX IF NOT EXISTS idx_qr_events_created
          ON qr_verification_events (created_at);
        `);
      }
    })().catch((err) => {
      migrationPromise = null;
      throw err;
    });
  }
  return migrationPromise;
}
