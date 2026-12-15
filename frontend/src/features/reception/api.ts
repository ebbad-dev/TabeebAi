import { api } from "../../services/apiClient";
import type { ReceptionAppointment, ChangeLogEntry, ResetResponse, Doctor } from "../../types/api";

export function fetchReceptionAppointments(params: { doctorId?: string; date?: string; status?: string }) {
  const qs = new URLSearchParams();
  if (params.doctorId) qs.set("doctor_id", params.doctorId);
  if (params.date) qs.set("date", params.date);
  if (params.status) qs.set("status", params.status);
  const query = qs.toString();
  return api.get<ReceptionAppointment[]>(`/reception/appointments${query ? `?${query}` : ""}`);
}

export function fetchChangeHistory() {
  return api.get<ChangeLogEntry[]>("/reception/history");
}

export function resetDemoData() {
  return api.post<ResetResponse>("/reception/reset");
}

export function fetchDoctors() {
  return api.get<Doctor[]>("/doctors");
}
