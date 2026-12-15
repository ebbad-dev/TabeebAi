import type { Doctor } from "../../types/api";

export function FilterBar({
  doctors,
  doctorId,
  date,
  status,
  onDoctorChange,
  onDateChange,
  onStatusChange,
}: {
  doctors: Doctor[];
  doctorId: string;
  date: string;
  status: string;
  onDoctorChange: (v: string) => void;
  onDateChange: (v: string) => void;
  onStatusChange: (v: string) => void;
}) {
  const fieldClass =
    "rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-dark-navy focus:outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <div className="flex flex-wrap items-center gap-3">
      <select value={doctorId} onChange={(e) => onDoctorChange(e.target.value)} className={fieldClass} aria-label="Filter by doctor">
        <option value="">All doctors</option>
        {doctors.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>
      <input
        type="date"
        value={date}
        onChange={(e) => onDateChange(e.target.value)}
        className={fieldClass}
        aria-label="Filter by date"
      />
      <select value={status} onChange={(e) => onStatusChange(e.target.value)} className={fieldClass} aria-label="Filter by status">
        <option value="">All statuses</option>
        <option value="BOOKED">Booked</option>
        <option value="CANCELLED">Cancelled</option>
        <option value="COMPLETED">Completed</option>
      </select>
      {(doctorId || date || status) && (
        <button
          onClick={() => {
            onDoctorChange("");
            onDateChange("");
            onStatusChange("");
          }}
          className="text-sm font-medium text-primary underline"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}
