import { StatusBadge } from "../../components/StatusBadge";
import { EmptyState } from "../../components/EmptyState";
import { CalendarX } from "lucide-react";
import type { ReceptionAppointment } from "../../types/api";

function formatDateTime(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Karachi" }),
    time: d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" }),
  };
}

export function AppointmentsTable({ appointments }: { appointments: ReceptionAppointment[] }) {
  if (appointments.length === 0) {
    return <EmptyState icon={CalendarX} title="No appointments found" description="Try adjusting the filters above." />;
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-text">
            <th className="px-4 py-3 font-medium">Patient</th>
            <th className="px-4 py-3 font-medium">Doctor</th>
            <th className="px-4 py-3 font-medium">Date</th>
            <th className="px-4 py-3 font-medium">Time</th>
            <th className="px-4 py-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {appointments.map((a) => {
            const { date, time } = formatDateTime(a.start_at);
            return (
              <tr key={a.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3">
                  <div className="font-medium text-dark-navy">{a.patient.name}</div>
                  {a.patient.email && <div className="text-xs text-muted-text">{a.patient.email}</div>}
                </td>
                <td className="px-4 py-3">
                  <div className="text-dark-navy">{a.doctor.name}</div>
                  <div className="text-xs text-muted-text">{a.doctor.specialty}</div>
                </td>
                <td className="px-4 py-3 text-dark-navy">{date}</td>
                <td className="px-4 py-3 font-mono text-dark-navy">{time}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={a.status} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
