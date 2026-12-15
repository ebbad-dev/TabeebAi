import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useAppointments } from '../hooks/useAppointments';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { formatClinicDate, formatClinicTime, greeting } from '../utils/date';
import type { Appointment } from '../types/appointment';

// ── Metric card ──────────────────────────────────────────────────────────────

interface MetricCardProps {
  title: string;
  subtitle: string;
  count: number | null;
  iconBg: string;
  icon: React.ReactNode;
}

function MetricCard({ title, subtitle, count, iconBg, icon }: MetricCardProps) {
  return (
    <Card className="p-6 flex flex-col justify-between gap-4">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-title text-title-md text-on-surface">{title}</h3>
          <p className="font-body text-body-sm text-on-surface-variant">{subtitle}</p>
        </div>
        <span className={`inline-flex h-10 w-10 items-center justify-center rounded-md ${iconBg}`}>{icon}</span>
      </header>
      <p className="font-headline text-headline-lg text-on-surface tabular-nums">
        {count === null ? '—' : count}
      </p>
    </Card>
  );
}

// ── Upcoming appointment card ─────────────────────────────────────────────────

function UpcomingCard({ appt, onNavigateToAssistant }: { appt: Appointment; onNavigateToAssistant: () => void }) {
  const initials = appt.doctor.name
    .replace('Dr. ', '')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <Card className="p-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container font-headline text-title-md">
            {initials}
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="font-title text-title-lg text-on-surface">{appt.doctor.name}</h3>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success-container px-3 py-1 text-on-success-container">
                <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                <span className="font-label text-label-md">Confirmed</span>
              </span>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              {appt.doctor.specialty} · ShifaCare Clinic
            </p>
            <div className="flex flex-wrap items-center gap-4 mt-2 text-on-surface">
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

        <footer className="flex flex-wrap items-center gap-3 md:justify-end">
          <button
            type="button"
            onClick={onNavigateToAssistant}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-border bg-surface px-4 py-2.5 font-label text-label-lg text-on-surface transition-colors duration-[120ms] hover:bg-surface-subtle"
          >
            Reschedule with AI
          </button>
        </footer>
      </div>
    </Card>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────

function NoUpcomingAppointments({ onBook }: { onBook: () => void }) {
  return (
    <Card className="p-8 flex flex-col items-center text-center gap-4">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-container">
        <CalendarIcon size={28} className="text-primary" />
      </div>
      <div>
        <h3 className="font-headline text-headline-md text-on-surface mb-1">No upcoming appointments</h3>
        <p className="font-body text-body-md text-on-surface-variant">
          Use the AI assistant to book your next visit with a ShifaCare doctor.
        </p>
      </div>
      <Button variant="primary" className="max-w-xs" onClick={onBook}>
        Book with AI Assistant
      </Button>
    </Card>
  );
}

// ── Unavailable / error states ────────────────────────────────────────────────

function AppointmentUnavailable() {
  return (
    <Card className="p-6 flex items-start gap-4 bg-warning-container border-warning-container">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-warning/20 text-on-warning-container">
        <InfoIcon />
      </span>
      <div>
        <p className="font-label text-label-lg text-on-warning-container mb-0.5">Appointment data unavailable</p>
        <p className="font-body text-body-sm text-on-warning-container/80">
          The appointments service is not yet online. This will be resolved once the backend is deployed.
        </p>
      </div>
    </Card>
  );
}

function AppointmentError({ message }: { message: string }) {
  return (
    <Card className="p-6 flex items-start gap-4 bg-error-container border-error-container">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-error/20 text-on-error-container">
        <InfoIcon />
      </span>
      <p className="font-body text-body-md text-on-error-container">{message}</p>
    </Card>
  );
}

// ── Main dashboard page ───────────────────────────────────────────────────────

export function PatientDashboardPage() {
  const { user } = useAuth();
  const { status, upcoming, data } = useAppointments();
  const navigate = useNavigate();

  const firstName = user?.name.split(' ')[0] ?? 'there';
  const completed = data.filter((a) => a.status === 'COMPLETED').length;
  const pending = 0; // pending_actions endpoint not yet available

  const nextAppointment = upcoming[0] ?? null;

  return (
    <>
      {/* Greeting + AI CTA */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface mb-1">
            {greeting()}, {firstName}.
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant">How can we help you today?</p>
        </div>
        <Button
          variant="primary"
          className="sm:w-auto"
          onClick={() => navigate('/app/assistant')}
        >
          <ChatIcon />
          Open AI Assistant
        </Button>
      </section>

      {/* AI Receptionist hero card */}
      <section>
        <Card className="p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex items-start gap-4 max-w-2xl">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary shadow-sm">
                <BotIcon size={24} />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="font-headline text-title-lg text-on-surface">Tabib AI Receptionist</h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary-container px-2.5 py-0.5 text-on-secondary-container">
                    <span className="h-1.5 w-1.5 rounded-full bg-secondary" aria-hidden="true" />
                    <span className="font-label text-label-md">Online</span>
                  </span>
                </div>
                <p className="font-body text-body-md text-on-surface-variant">
                  Ask in plain language to book a new visit, reschedule your appointment, or check doctor availability in real time.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/app/assistant')}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-4 py-2 font-label text-label-lg text-on-surface hover:border-primary hover:bg-primary-container/40 transition-colors duration-[120ms]"
              >
                <span aria-hidden="true">🔄</span>
                <span>Reschedule my appointment</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/app/assistant')}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-4 py-2 font-label text-label-lg text-on-surface hover:border-primary hover:bg-primary-container/40 transition-colors duration-[120ms]"
              >
                <span aria-hidden="true">➕</span>
                <span>Book an appointment</span>
              </button>
            </div>
          </div>
        </Card>
      </section>

      {/* Summary metric cards */}
      <section aria-label="Appointment summary" className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <MetricCard
          title="Upcoming appointments"
          subtitle="Scheduled visits"
          count={status === 'success' ? upcoming.length : null}
          iconBg="bg-primary-container text-primary"
          icon={<CalendarCheckIcon />}
        />
        <MetricCard
          title="Completed appointments"
          subtitle="Past clinic visits"
          count={status === 'success' ? completed : null}
          iconBg="bg-success-container text-on-success-container"
          icon={<CheckCircleIcon />}
        />
        <MetricCard
          title="Pending confirmations"
          subtitle="Awaiting your approval"
          count={status === 'success' ? pending : null}
          iconBg="bg-warning-container text-on-warning-container"
          icon={<ClockIcon />}
        />
      </section>

      {/* Upcoming appointment section */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-md text-on-surface">Upcoming appointment</h2>
          <button
            type="button"
            onClick={() => navigate('/app/appointments')}
            className="font-label text-label-lg text-primary hover:underline"
          >
            View all appointments
          </button>
        </div>

        {status === 'loading' && (
          <Card className="p-8 flex items-center justify-center gap-3">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-primary" />
            <p className="font-body text-body-md text-on-surface-variant">Loading appointments…</p>
          </Card>
        )}

        {status === 'unavailable' && <AppointmentUnavailable />}
        {status === 'error' && <AppointmentError message="Could not load appointment data. Please refresh the page." />}

        {status === 'success' && nextAppointment && (
          <UpcomingCard
            appt={nextAppointment}
            onNavigateToAssistant={() => navigate('/app/assistant')}
          />
        )}

        {status === 'success' && !nextAppointment && (
          <NoUpcomingAppointments onBook={() => navigate('/app/assistant')} />
        )}
      </section>
    </>
  );
}

// ── Inline SVG icons (no extra dependency) ────────────────────────────────────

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
function CalendarCheckIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /><polyline points="9 16 11 18 15 14" />
    </svg>
  );
}
function CheckCircleIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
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
function ChatIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}
function BotIcon({ size = 20 }: { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="10" rx="2" /><circle cx="12" cy="5" r="2" /><line x1="12" y1="7" x2="12" y2="11" /><line x1="8" y1="16" x2="8" y2="16" /><line x1="16" y1="16" x2="16" y2="16" />
    </svg>
  );
}
