import { History } from "lucide-react";
import { EmptyState } from "../../components/EmptyState";
import type { ChangeLogEntry } from "../../types/api";

const actionLabel: Record<string, string> = {
  BOOK: "Booked",
  RESCHEDULE: "Rescheduled",
  CANCEL: "Cancelled",
};

function fmt(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-GB", {
    weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi",
  });
}

export function ChangeHistory({ entries }: { entries: ChangeLogEntry[] }) {
  if (entries.length === 0) {
    return <EmptyState icon={History} title="No changes yet" description="Appointment changes will appear here." />;
  }

  return (
    <ul className="flex flex-col gap-3">
      {entries.map((e) => (
        <li key={e.id} className="rounded-xl border border-border bg-surface p-4 text-sm">
          <p className="font-medium text-dark-navy">
            {actionLabel[e.action] ?? e.action} — {e.patient.name} with {e.doctor.name}
          </p>
          <p className="mt-1 text-muted-text">
            {e.old_start_at && <>From {fmt(e.old_start_at)} </>}
            {e.new_start_at && <>to {fmt(e.new_start_at)}</>}
            {!e.new_start_at && !e.old_start_at && "No time change recorded"}
          </p>
          <p className="mt-1 text-xs text-muted-text">{fmt(e.created_at)}</p>
        </li>
      ))}
    </ul>
  );
}
