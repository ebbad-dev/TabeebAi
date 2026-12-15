import type { AppointmentStatus } from "../types/api";

const config: Record<AppointmentStatus, { label: string; className: string }> = {
  BOOKED: { label: "Booked", className: "bg-success-container text-success" },
  CANCELLED: { label: "Cancelled", className: "bg-error-container text-error" },
  COMPLETED: { label: "Completed", className: "bg-surface-container text-muted-text" },
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const c = config[status];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${c.className}`}>
      {c.label}
    </span>
  );
}
