export type UserRole = 'PATIENT' | 'RECEPTION';
export type AccountStatus = 'ACTIVE' | 'INACTIVE';
export type AppointmentStatus = 'BOOKED' | 'COMPLETED' | 'CANCELLED';
export type PendingActionType = 'BOOK' | 'RESCHEDULE' | 'CANCEL';
export type PendingActionStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';
export type ChangeAction = 'BOOKED' | 'RESCHEDULED' | 'CANCELLED';
export type QrVerificationOutcome =
  | 'VALID'
  | 'EXPIRED'
  | 'REPLAYED'
  | 'REVOKED'
  | 'INACTIVE'
  | 'INVALID';

export type ChatIntent =
  | 'BOOK'
  | 'RESCHEDULE'
  | 'CANCEL'
  | 'CHECK_AVAILABILITY'
  | 'CLARIFY'
  | 'GENERAL_QUESTION'
  | 'EMERGENCY'
  | 'CONFIRM_PENDING'
  | 'REJECT_PENDING';

export type ChatResponseStatus =
  | 'message'
  | 'confirmation_required'
  | 'slot_unavailable'
  | 'clarification_required'
  | 'emergency'
  | 'completed'
  | 'error';

export interface UserDTO {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  patientReferenceId: string;
  accountStatus: AccountStatus;
  lastActiveAt: string | null;
  createdAt?: string;
}

export interface AdminUserDTO extends UserDTO {
  bookedAppointmentsCount: number;
  totalAppointmentsCount: number;
  isSeedAccount: boolean;
}

export interface DoctorDTO {
  id: string;
  slug: string;
  name: string;
  specialty: string;
  workingDays: number[];
  workingDaysLabel: string;
  startHour: string;
  endHour: string;
  slotMinutes: number;
}

export interface AppointmentDTO {
  id: string;
  referenceCode: string;
  patientId: string;
  patientName: string;
  patientEmail: string;
  patientReferenceId?: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  startAt: string;
  endAt: string;
  dateIso: string;
  fullDate: string;
  timeLabel: string;
  status: AppointmentStatus;
  notes: string | null;
  checkedInAt?: string | null;
}

export interface AlternativeSlotDTO {
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  dateIso: string;
  fullDate: string;
  timeHHMM: string;
  startAt: string;
  endAt: string;
}

export interface PendingActionDTO {
  id: string;
  patientId: string;
  conversationId: string | null;
  appointmentId: string | null;
  actionType: PendingActionType;
  status: PendingActionStatus;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  oldDoctorName: string | null;
  oldDoctorSpecialty: string | null;
  oldStartAt: string | null;
  oldFullDate: string | null;
  oldTimeLabel: string | null;
  proposedStartAt: string | null;
  proposedEndAt: string | null;
  proposedDateIso: string | null;
  proposedFullDate: string | null;
  proposedTimeLabel: string | null;
  expiresAt: string;
  confirmedAt: string | null;
  createdAt: string;
}

export interface ChangeLogDTO {
  id: string;
  appointmentId: string;
  referenceCode: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  action: ChangeAction;
  previousStartAt: string | null;
  previousFullDate: string | null;
  previousTimeLabel: string | null;
  newStartAt: string | null;
  newFullDate: string | null;
  newTimeLabel: string | null;
  changedByName: string;
  changedByRole: UserRole;
  note: string | null;
  createdAt: string;
}

export interface SlotAvailabilityDTO {
  doctor: DoctorDTO;
  dateIso: string;
  fullDate: string;
  isClinicOpen: boolean;
  isDoctorWorking: boolean;
  unavailableReason: string | null;
  slots: {
    timeHHMM: string;
    startAt: string;
    endAt: string;
    available: boolean;
    reason?: string;
  }[];
  availableSlots: string[];
}

export interface ChatMessageDTO {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  statusTag: ChatResponseStatus | null;
  pendingAction?: PendingActionDTO | null;
  alternatives?: AlternativeSlotDTO[] | null;
  createdAt: string;
}

export interface ChatResponseDTO {
  conversationId: string;
  status: ChatResponseStatus;
  reply: string;
  userMessage: ChatMessageDTO;
  assistantMessage: ChatMessageDTO;
  pendingAction: PendingActionDTO | null;
  alternatives: AlternativeSlotDTO[];
}

export interface QrPassDTO {
  qrPayload: string;
  patientReferenceId: string;
  fullName: string;
  accountStatus: AccountStatus;
  issuedAt: string;
  expiresAt: string;
  nextBookedAppointment: AppointmentDTO | null;
}

export interface QrVerificationResultDTO {
  valid: boolean;
  status: QrVerificationOutcome;
  method: 'QR_SCAN' | 'MANUAL_ID';
  message: string;
  verifiedAt: string;
  patient?: {
    id: string;
    fullName: string;
    email: string;
    patientReferenceId: string;
    accountStatus: AccountStatus;
  };
  appointments?: AppointmentDTO[];
}

export interface QrVerificationEventDTO {
  id: string;
  patientName: string | null;
  patientReferenceId: string | null;
  verifiedByName: string;
  method: 'QR_SCAN' | 'MANUAL_ID';
  outcome: QrVerificationOutcome;
  note: string | null;
  createdAt: string;
}

export interface ClinicMetaDTO {
  clinicName: string;
  location: string;
  timezone: string;
  clinicNowIso: string;
  clinicDateLabel: string;
  aiStatus?: {
    openrouterConfigured: boolean;
    groqConfigured: boolean;
    geminiConfigured: boolean;
    primaryProvider: 'openrouter' | 'groq' | 'gemini' | 'none';
    retellConfigured: boolean;
  };
}
