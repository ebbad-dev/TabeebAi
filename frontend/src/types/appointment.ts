export type AppointmentStatus = 'BOOKED' | 'CANCELLED' | 'COMPLETED';

export interface AppointmentDoctor {
  id: string;
  name: string;
  specialty: string;
}

export interface Appointment {
  id: string;
  doctor: AppointmentDoctor;
  start_at: string; // ISO 8601 with timezone, e.g. "2026-12-17T11:00:00+05:00"
  end_at: string;
  status: AppointmentStatus;
}
