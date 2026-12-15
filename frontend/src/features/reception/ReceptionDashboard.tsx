import { useCallback, useEffect, useState } from "react";
import { LayoutDashboard, History as HistoryIcon, LogOut, Stethoscope } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { ErrorState } from "../../components/EmptyState";
import { FilterBar } from "./FilterBar";
import { AppointmentsTable } from "./AppointmentsTable";
import { ChangeHistory } from "./ChangeHistory";
import { ResetDemoData } from "./ResetDemoData";
import { fetchReceptionAppointments, fetchChangeHistory, fetchDoctors } from "./api";
import type { ReceptionAppointment, ChangeLogEntry, Doctor } from "../../types/api";

type Tab = "overview" | "history";

export function ReceptionDashboard() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<Tab>("overview");
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<ReceptionAppointment[]>([]);
  const [history, setHistory] = useState<ChangeLogEntry[]>([]);
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [docs, appts, hist] = await Promise.all([
        fetchDoctors(),
        fetchReceptionAppointments({ doctorId, date, status }),
        fetchChangeHistory(),
      ]);
      setDoctors(docs);
      setAppointments(appts);
      setHistory(hist);
    } catch {
      setError("Couldn't load reception data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [doctorId, date, status]);

  useEffect(() => {
    load();
  }, [load]);

  const bookedCount = appointments.filter((a) => a.status === "BOOKED").length;

  return (
    <div className="flex min-h-screen flex-col bg-background lg:flex-row">
      <aside className="flex shrink-0 flex-col justify-between border-b border-border bg-surface px-4 py-6 lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex flex-col gap-8">
          <div className="flex items-center gap-3 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-dark-navy text-on-primary">
              <Stethoscope className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-sm font-bold tracking-tight text-dark-navy">TABIB AI</span>
              <span className="text-xs text-muted-text">Reception Desk</span>
            </div>
          </div>

          <nav aria-label="Reception navigation" className="flex flex-col gap-1">
            <button
              onClick={() => setTab("overview")}
              className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                tab === "overview" ? "bg-primary-container text-on-primary-container" : "text-muted-text hover:bg-surface-container"
              }`}
            >
              <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
              Overview
            </button>
            <button
              onClick={() => setTab("history")}
              className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                tab === "history" ? "bg-primary-container text-on-primary-container" : "text-muted-text hover:bg-surface-container"
              }`}
            >
              <HistoryIcon className="h-5 w-5" aria-hidden="true" />
              Change history
            </button>
          </nav>
        </div>

        <div className="mt-6 border-t border-border pt-4 lg:mt-0">
          <p className="px-3 text-xs text-muted-text">Signed in as</p>
          <p className="px-3 text-sm font-medium text-dark-navy">{user?.name}</p>
          <button
            onClick={logout}
            className="mt-2 flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-muted-text hover:bg-error-container hover:text-error"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Log out
          </button>
        </div>
      </aside>

      <main className="flex-1 px-4 py-6 lg:px-10">
        <div className="mx-auto flex max-w-[1152px] flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-dark-navy">ShifaCare Family Clinic</h1>
              <p className="text-sm text-muted-text">Clinic date: Tuesday, 15 December 2026</p>
            </div>
            <ResetDemoData onDone={load} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SummaryCard label="Booked appointments" value={bookedCount} />
            <SummaryCard label="Doctors" value={doctors.length} />
            <SummaryCard label="Change history entries" value={history.length} />
          </div>

          {error && <ErrorState message={error} onRetry={load} />}

          {tab === "overview" && (
            <div className="flex flex-col gap-4">
              <FilterBar
                doctors={doctors}
                doctorId={doctorId}
                date={date}
                status={status}
                onDoctorChange={setDoctorId}
                onDateChange={setDate}
                onStatusChange={setStatus}
              />
              {loading ? <SkeletonTable /> : <AppointmentsTable appointments={appointments} />}
            </div>
          )}

          {tab === "history" && (loading ? <SkeletonTable /> : <ChangeHistory entries={history} />)}
        </div>
      </main>
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <p className="text-xs uppercase tracking-wide text-muted-text">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold text-dark-navy">{value}</p>
    </div>
  );
}

function SkeletonTable() {
  return (
    <div className="animate-pulse rounded-2xl border border-border bg-surface p-6">
      <div className="h-4 w-1/3 rounded bg-surface-container" />
      <div className="mt-4 flex flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-10 rounded bg-surface-container" />
        ))}
      </div>
    </div>
  );
}
