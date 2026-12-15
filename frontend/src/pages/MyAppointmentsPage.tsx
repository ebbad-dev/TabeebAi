import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppointments } from '../hooks/useAppointments';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { formatClinicDate, formatClinicTime } from '../utils/date';
import type { Appointment, AppointmentStatus } from '../types/appointment';

// ── Status badge ──────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<AppointmentStatus, string> = {
  BOOKED: 'bg-success-container text-on-success-container',
  COMPLETED: 'bg-primary-container text-on-primary-container',
  CANCELLED: 'bg-error-container text-on-error-container',
};

const STATUS_DOT: Record<AppointmentStatus, string> = {
  BOOKED: 'bg-success',
  COMPLETED: 'bg-primary',
  CANCELLED: 'bg-error',
};

const STATUS_LABEL: Record<AppointmentStatus, string> = {
  BOOKED: 'Confirmed',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

function StatusBadge({ status }: { status: AppointmentStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 font-label text-label-md ${STATUS_STYLES[status]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status]}`} aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}

// ── Appointment card ──────────────────────────────────────────────────────────

function AppointmentCard({ appt }: { appt: Appointment }) {
  const initials = appt.doctor.name
    .replace('Dr. ', '')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const avatarBg =
    appt.status === 'CANCELLED'
      ? 'bg-error-container text-on-error-container'
      : appt.status === 'COMPLETED'
      ? 'bg-surface-container text-on-primary-container'
      : 'bg-primary-container text-on-primary-container';

  return (
    <Card className="p-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-headline text-title-md ${avatarBg}`}>
            {initials}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5 mb-1">
              <h2 className="font-title text-title-lg text-on-surface">{appt.doctor.name}</h2>
              <StatusBadge status={appt.status} />
            </div>
            <p className="font-body text-body-md text-on-surface-variant mb-2">
              {appt.doctor.specialty} · ShifaCare Clinic
            </p>
            <div className="flex flex-wrap items-center gap-4 text-on-surface">
              <span className="inline-flex items-center gap-1.5 font-body text-body-md tabular-nums">
                <CalendarIcon className="text-primary" />
                {formatClinicDate(appt.start_at)}
              </span>
              <span className="inline-flex items-center gap-1.5 font-body text-body-md tabular-nums">
                <ClockIcon className="text-primary" />
                {formatClinicTime(appt.start_at)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

// ── Tab types ─────────────────────────────────────────────────────────────────

type TabKey = 'upcoming' | 'past' | 'cancelled';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'cancelled', label: 'Cancelled' },
];

// ── UI states ─────────────────────────────────────────────────────────────────

function LoadingState() {
  return (
    <Card className="p-8 flex items-center justify-center gap-3">
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-primary" />
      <p className="font-body text-body-md text-on-surface-variant">Loading appointments…</p>
    </Card>
  );
}

function EmptyState({ tab, onBook }: { tab: TabKey; onBook: () => void }) {
  const messages: Record<TabKey, { heading: string; body: string }> = {
    upcoming: {
      heading: 'No upcoming appointments',
      body: 'Use the AI assistant to book your next visit with a ShifaCare doctor.',
    },
    past: { heading: 'No past appointments', body: 'Your completed visits will appear here.' },
    cancelled: { heading: 'No cancelled appointments', body: 'Cancelled visits will appear here.' },
  };
  const { heading, body } = messages[tab];
  return (
    <Card className="p-8 flex flex-col items-center text-center gap-4">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-container">
        <CalendarIcon size={28} className="text-primary" />
      </div>
      <div>
        <h3 className="font-headline text-headline-md text-on-surface mb-1">{heading}</h3>
        <p className="font-body text-body-md text-on-surface-variant">{body}</p>
      </div>
      {tab === 'upcoming' && (
        <Button variant="primary" className="max-w-xs" onClick={onBook}>
          Book with AI Assistant
        </Button>
      )}
    </Card>
  );
}

function UnavailableState() {
  return (
    <Card className="p-6 flex items-start gap-4 bg-warning-container border-warning-container">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-warning/20 text-on-warning-container">
        <InfoIcon />
      </span>
      <div>
        <p className="font-label text-label-lg text-on-warning-container mb-0.5">
          Appointments service unavailable
        </p>
        <p className="font-body text-body-sm text-on-warning-container/80">
          The backend service is not yet online. This will be resolved once Ebbad's API is deployed.
        </p>
      </div>
    </Card>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card className="p-6 flex flex-col items-start gap-4 bg-error-container border-error-container">
      <div className="flex items-start gap-3">
        <InfoIcon />
        <p className="font-body text-body-md text-on-error-container">{message}</p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="font-label text-label-lg text-primary hover:underline"
      >
        Try again
      </button>
    </Card>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function MyAppointmentsPage() {
  const navigate = useNavigate();
  const { status, data, error } = useAppointments();
  const [activeTab, setActiveTab] = useState<TabKey>('upcoming');
  const [search, setSearch] = useState('');

  const upcoming = data.filter((a) => a.status === 'BOOKED');
  const past = data.filter((a) => a.status === 'COMPLETED');
  const cancelled = data.filter((a) => a.status === 'CANCELLED');

  const tabData: Record<TabKey, Appointment[]> = { upcoming, past, cancelled };

  const filtered = tabData[activeTab].filter((a) =>
    a.doctor.name.toLowerCase().includes(search.toLowerCase()) ||
    a.doctor.specialty.toLowerCase().includes(search.toLowerCase())
  );

  const tabCounts: Record<TabKey, number> = {
    upcoming: upcoming.length,
    past: past.length,
    cancelled: cancelled.length,
  };

  // Key to force remount of useAppointments on retry
  function handleRetry() {
    window.location.reload();
  }

  return (
    <>
      {/* Page heading */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface mb-1">My Appointments</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            View your scheduled, past and cancelled visits. Changes always require confirmation.
          </p>
        </div>
        <Button variant="primary" className="sm:w-auto" onClick={() => navigate('/app/assistant')}>
          <PlusIcon />
          Book with AI
        </Button>
      </section>

      {/* Filter tabs + search */}
      {status === 'success' && (
        <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="inline-flex rounded-md border border-border bg-surface p-1 gap-1 w-fit" role="tablist">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => { setActiveTab(tab.key); setSearch(''); }}
                className={`rounded-sm px-4 py-2 font-label text-label-md transition-colors duration-[120ms] ${
                  activeTab === tab.key
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label} ({tabCounts[tab.key]})
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72 flex items-center">
            <SearchIcon className="absolute left-3.5 text-on-surface-variant pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search doctor or specialty…"
              className="w-full rounded-md border border-border bg-surface pl-10 pr-3.5 py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </section>
      )}

      {/* Content */}
      <section className="flex flex-col gap-4">
        {status === 'loading' && <LoadingState />}
        {status === 'unavailable' && <UnavailableState />}
        {status === 'error' && (
          <ErrorState
            message={error ?? 'Could not load appointments.'}
            onRetry={handleRetry}
          />
        )}
        {status === 'success' && filtered.length === 0 && (
          <EmptyState tab={activeTab} onBook={() => navigate('/app/assistant')} />
        )}
        {status === 'success' && filtered.map((appt) => (
          <AppointmentCard key={appt.id} appt={appt} />
        ))}
      </section>
    </>
  );
}

// ── Inline SVG icons ──────────────────────────────────────────────────────────

function CalendarIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}
function ClockIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
function InfoIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}
function PlusIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}
function SearchIcon({ className = '' }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}
