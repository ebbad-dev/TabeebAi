import { relations, sql } from 'drizzle-orm';
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  role: text('role').notNull(), // 'PATIENT' | 'RECEPTION'
  patientReferenceId: text('patient_reference_id'),
  accountStatus: text('account_status').default('ACTIVE').notNull(), // 'ACTIVE' | 'INACTIVE'
  lastActiveAt: timestamp('last_active_at', { withTimezone: true }),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const doctors = pgTable('doctors', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  specialty: text('specialty').notNull(),
  workingDays: jsonb('working_days').$type<number[]>().notNull(), // ISO weekday 1=Mon..7=Sun
  workingDaysLabel: text('working_days_label').notNull(),
  startHour: text('start_hour').notNull(), // HH:mm in Asia/Karachi
  endHour: text('end_hour').notNull(), // HH:mm in Asia/Karachi
  slotMinutes: integer('slot_minutes').default(30).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const appointments = pgTable(
  'appointments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    referenceCode: text('reference_code').notNull().unique(),
    patientId: uuid('patient_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    doctorId: uuid('doctor_id')
      .references(() => doctors.id, { onDelete: 'cascade' })
      .notNull(),
    startAt: timestamp('start_at', { withTimezone: true }).notNull(),
    endAt: timestamp('end_at', { withTimezone: true }).notNull(),
    status: text('status').default('BOOKED').notNull(), // 'BOOKED' | 'COMPLETED' | 'CANCELLED'
    notes: text('notes'),
    checkedInAt: timestamp('checked_in_at', { withTimezone: true }),
    checkedInByUserId: uuid('checked_in_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('unique_active_doctor_slot')
      .on(table.doctorId, table.startAt)
      .where(sql`${table.status} = 'BOOKED'`),
    index('idx_appointments_patient_start').on(table.patientId, table.startAt),
    index('idx_appointments_doctor_start').on(table.doctorId, table.startAt),
  ],
);

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').default('Tabib AI Consultation').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_conversations_patient').on(table.patientId)],
);

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id')
      .references(() => conversations.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(), // 'user' | 'assistant' | 'system'
    content: text('content').notNull(),
    statusTag: text('status_tag'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_messages_conversation_created').on(table.conversationId, table.createdAt)],
);

export const pendingActions = pgTable(
  'pending_actions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    conversationId: uuid('conversation_id').references(() => conversations.id, {
      onDelete: 'set null',
    }),
    appointmentId: uuid('appointment_id').references(() => appointments.id, {
      onDelete: 'set null',
    }),
    actionType: text('action_type').notNull(), // 'BOOK' | 'RESCHEDULE' | 'CANCEL'
    doctorId: uuid('doctor_id')
      .references(() => doctors.id, { onDelete: 'cascade' })
      .notNull(),
    oldDoctorId: uuid('old_doctor_id').references(() => doctors.id, { onDelete: 'set null' }),
    oldStartAt: timestamp('old_start_at', { withTimezone: true }),
    proposedStartAt: timestamp('proposed_start_at', { withTimezone: true }),
    proposedEndAt: timestamp('proposed_end_at', { withTimezone: true }),
    status: text('status').default('PENDING').notNull(), // 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED'
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_pending_actions_patient_status').on(table.patientId, table.status)],
);

export const changeLogs = pgTable(
  'change_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .references(() => appointments.id, { onDelete: 'cascade' })
      .notNull(),
    patientId: uuid('patient_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    doctorId: uuid('doctor_id')
      .references(() => doctors.id, { onDelete: 'cascade' })
      .notNull(),
    action: text('action').notNull(), // 'BOOKED' | 'RESCHEDULED' | 'CANCELLED'
    previousStartAt: timestamp('previous_start_at', { withTimezone: true }),
    newStartAt: timestamp('new_start_at', { withTimezone: true }),
    changedByUserId: uuid('changed_by_user_id')
      .references(() => users.id, { onDelete: 'set null' })
      .notNull(),
    changedByRole: text('changed_by_role').notNull(),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_change_logs_created').on(table.createdAt)],
);

export const qrCredentials = pgTable(
  'qr_credentials',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    tokenPreview: text('token_preview').notNull(),
    issuedAt: timestamp('issued_at', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (table) => [index('idx_qr_credentials_patient').on(table.patientId, table.issuedAt)],
);

export const qrVerificationEvents = pgTable(
  'qr_verification_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    credentialId: uuid('credential_id').references(() => qrCredentials.id, {
      onDelete: 'set null',
    }),
    patientId: uuid('patient_id').references(() => users.id, { onDelete: 'set null' }),
    verifiedByUserId: uuid('verified_by_user_id')
      .references(() => users.id, { onDelete: 'set null' })
      .notNull(),
    method: text('method').notNull(), // 'QR_SCAN' | 'MANUAL_ID'
    outcome: text('outcome').notNull(), // 'VALID' | 'EXPIRED' | 'REPLAYED' | 'REVOKED' | 'INACTIVE' | 'INVALID'
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_qr_events_created').on(table.createdAt)],
);

export const usersRelations = relations(users, ({ many }) => ({
  appointments: many(appointments),
  conversations: many(conversations),
  pendingActions: many(pendingActions),
  qrCredentials: many(qrCredentials),
}));

export const doctorsRelations = relations(doctors, ({ many }) => ({
  appointments: many(appointments),
}));

export const appointmentsRelations = relations(appointments, ({ one, many }) => ({
  patient: one(users, { fields: [appointments.patientId], references: [users.id] }),
  doctor: one(doctors, { fields: [appointments.doctorId], references: [doctors.id] }),
  changeLogs: many(changeLogs),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  patient: one(users, { fields: [conversations.patientId], references: [users.id] }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
}));
