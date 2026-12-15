// Shared TypeScript types mirroring docs/API_CONTRACT.md.
// Neither Laiba nor Ebbad may change these shapes without updating the contract doc.

export type Role = "PATIENT" | "RECEPTION";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  working_days: string[];
  hours_start: string;
  hours_end: string;
}

export interface AvailabilityResponse {
  doctor_id: string;
  date: string;
  available_slots: string[];
}

export type AppointmentStatus = "BOOKED" | "CANCELLED" | "COMPLETED";

export interface DoctorBrief {
  id: string;
  name: string;
  specialty: string;
}

export interface PatientBrief {
  id: string;
  name: string;
  email?: string;
}

export interface Appointment {
  id: string;
  doctor: DoctorBrief;
  start_at: string;
  end_at: string;
  status: AppointmentStatus;
}

export interface ReceptionAppointment {
  id: string;
  patient: PatientBrief;
  doctor: DoctorBrief;
  start_at: string;
  end_at: string;
  status: AppointmentStatus;
}

export type ChangeAction = "BOOK" | "RESCHEDULE" | "CANCEL";

export interface ChangeLogEntry {
  id: string;
  appointment_id: string;
  patient: PatientBrief;
  doctor: DoctorBrief;
  action: ChangeAction;
  old_start_at: string | null;
  new_start_at: string | null;
  actor_id: string;
  created_at: string;
}

export type PendingActionType = "BOOK" | "RESCHEDULE" | "CANCEL";

export interface PendingAction {
  id: string;
  type: PendingActionType;
  proposed: {
    doctor: DoctorBrief;
    start_at: string;
    end_at: string;
  };
  expires_at: string;
}

export interface ChatResponse {
  conversation_id: string;
  assistant_message: string;
  intent: string;
  pending_action: PendingAction | null;
  alternatives: string[];
}

export interface ConfirmActionResponse {
  status: "CONFIRMED";
  appointment: Appointment | null;
}

export interface CancelActionResponse {
  status: "CANCELLED";
}

export interface ResetResponse {
  message: string;
  appointments_restored: number;
}

export interface ApiError {
  detail: string | { message: string; alternatives?: string[] };
  code?: string;
}
