import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import { motion } from 'motion/react';
import { api, ApiError } from '../lib/api';
import {
  CLINIC_DOCTORS,
  addDaysToIsoDate,
  formatFullDateFromIso,
  formatTime12h,
  toKarachiParts,
} from '../shared/clinic';
import type {
  AppointmentDTO,
  ClinicMetaDTO,
  PendingActionDTO,
  UserDTO,
} from '../shared/types';
import { type AnatomyFocusKey, getDoctorVisualByNameOrSlug } from '../lib/doctorAssets';
import type { AppRoute } from '../components/AppShell';
import { ClinicAnatomy3D } from '../components/ClinicAnatomy3D';
import { DoctorAvatar } from '../components/DoctorAvatar';
import {
  StatusBadge,
  getAppointmentStatusLabel,
  getAppointmentStatusTone,
} from '../components/StatusBadge';

interface PatientDashboardPageProps {
  user: UserDTO;
  clinicMeta?: ClinicMetaDTO | null;
  onNavigate: (route: AppRoute, presetPrompt?: string) => void;
}

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getCalendarChip(isoDate: string): { dayNum: string; dayShort: string } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return {
    dayNum: String(d),
    dayShort: SHORT_WEEKDAYS[dt.getUTCDay()],
  };
}

export const PatientDashboardPage: React.FC<PatientDashboardPageProps> = ({
  user,
  clinicMeta,
  onNavigate,
}) => {
  const [appointments, setAppointments] = useState<AppointmentDTO[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [activePending, setActivePending] = useState<PendingActionDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const clinicTodayIso = useMemo(() => {
    if (clinicMeta?.clinicNowIso) {
      return toKarachiParts(clinicMeta.clinicNowIso).isoDate;
    }
    return '2026-12-15';
  }, [clinicMeta]);

  const [selectedDateIso, setSelectedDateIso] = useState<string>(clinicTodayIso);
  const [anatomyFocus, setAnatomyFocus] = useState<AnatomyFocusKey>('overview');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getMyAppointments();
      setAppointments(data.appointments);
      setPendingCount(data.pendingCount);
      setActivePending(data.activePendingAction);

      const firstBooked = data.appointments.find((a) => a.status === 'BOOKED');
      if (firstBooked) {
        setSelectedDateIso(firstBooked.dateIso);
        setAnatomyFocus(getDoctorVisualByNameOrSlug(firstBooked.doctorName).focusKey);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load your dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const upcoming = appointments.filter((a) => a.status === 'BOOKED');
  const completed = appointments.filter((a) => a.status === 'COMPLETED');
  const nextAppt = upcoming[0] ?? null;
  const firstName = user.fullName.split(' ')[0];

  const weekDays = useMemo(
    () =>
      [0, 1, 2, 3, 4, 5, 6].map((offset) => {
        const iso = addDaysToIsoDate(clinicTodayIso, offset);
        const { dayNum, dayShort } = getCalendarChip(iso);
        const hasBooked = upcoming.some((a) => a.dateIso === iso);
        return { iso, dayNum, dayShort, hasBooked };
      }),
    [clinicTodayIso, upcoming],
  );

  const daySchedule = useMemo(
    () => upcoming.filter((a) => a.dateIso === selectedDateIso),
    [upcoming, selectedDateIso],
  );

  const focusedDoctor = useMemo(() => {
    if (anatomyFocus === 'overview') return null;
    return (
      CLINIC_DOCTORS.find(
        (d) => getDoctorVisualByNameOrSlug(d.slug).focusKey === anatomyFocus,
      ) ?? null
    );
  }, [anatomyFocus]);

  return (
    <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 py-6 sm:px-6 xl:px-8 pb-24 lg:pb-12 flex flex-col gap-6">
      {/* Greeting & Primary Action Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B0F17] tracking-tight">
            Good morning, {firstName}.
          </h1>
          <p className="text-sm text-[#4E5D73] mt-0.5">
            How can we help you today? Manage your ShifaCare schedule and AI bookings below.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/app/assistant')}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#2FA5FF] px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-[#2FA5FF]/25 hover:bg-[#0F7AE5] transition-colors whitespace-nowrap shrink-0"
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          <span>Open AI Assistant</span>
        </button>
      </section>

      {/* Active Pending Confirmation Alert */}
      {activePending && (
        <section className="rounded-[20px] border border-[#F59E0B]/50 bg-[#FFEEDE]/80 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-[#7C2D12]">
              You have an appointment change awaiting confirmation
            </p>
            <p className="text-xs text-[#7C2D12]/90 mt-0.5">
              {activePending.actionType} with {activePending.doctorName}
              {activePending.proposedFullDate ? ` on ${activePending.proposedFullDate}` : ''}
              . Your appointment will only be updated after confirmation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/app/assistant')}
            className="inline-flex w-fit items-center gap-2 rounded-full bg-[#0B0F17] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            <span>Review in AI Assistant</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#2FA5FF]" aria-hidden="true" />
          </button>
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-[20px] border border-[#DC2626]/30 bg-[#FFEDEA] p-4 flex items-center justify-between gap-4 text-sm text-[#7F1D1D]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadData}
            className="rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B0F17] border border-[#DCE5F0]"
          >
            Retry
          </button>
        </div>
      )}

      {/* Carelink 3-Column Bento Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (4 cols): Care Schedule + Our Doctors */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="xl:col-span-4 flex flex-col gap-6"
        >
          {/* Care Schedule Card */}
          <article className="care-card rounded-[24px] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B0F17]">
                  Care Schedule
                </h2>
                <p className="text-xs text-[#4E5D73]">
                  Week of 15 Dec 2026
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/app/appointments')}
                className="text-xs font-semibold text-[#2FA5FF] hover:text-[#0F7AE5]"
              >
                View all
              </button>
            </div>

            {/* 7-Day Interactive Strip */}
            <div className="grid grid-cols-7 gap-1.5 mb-5">
              {weekDays.map((day) => {
                const selected = selectedDateIso === day.iso;
                return (
                  <button
                    key={day.iso}
                    type="button"
                    onClick={() => setSelectedDateIso(day.iso)}
                    className={`flex flex-col items-center justify-center rounded-2xl py-2.5 px-1 border ${
                      selected
                        ? 'bg-[#0B0F17] border-[#0B0F17] text-white'
                        : 'bg-[#F4F7FB] border-transparent text-[#0B0F17] hover:border-[#DCE5F0]'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-semibold ${
                        selected ? 'text-white/75' : 'text-[#4E5D73]'
                      }`}
                    >
                      {day.dayShort}
                    </span>
                    <span className="font-display text-sm font-bold tabular-nums mt-0.5">
                      {day.dayNum}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`mt-1 h-1.5 w-1.5 rounded-full ${
                        day.hasBooked
                          ? selected
                            ? 'bg-[#2FA5FF]'
                            : 'bg-[#2FA5FF]'
                          : 'bg-transparent'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Selected Day Timeline */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[#4E5D73]">
                <span className="font-semibold text-[#0B0F17] tabular-nums">
                  {formatFullDateFromIso(selectedDateIso)}
                </span>
                <span className="tabular-nums">
                  {daySchedule.length} {daySchedule.length === 1 ? 'visit' : 'visits'}
                </span>
              </div>

              {loading ? (
                <div className="rounded-2xl border border-[#DCE5F0] bg-[#F4F7FB] p-4 text-xs text-[#4E5D73]">
                  Loading your schedule...
                </div>
              ) : daySchedule.length > 0 ? (
                daySchedule.map((appt) => (
                  <div
                    key={appt.id}
                    className="rounded-2xl border border-[#DCE5F0] bg-[#F4F7FB] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <DoctorAvatar
                        doctorNameOrSlug={appt.doctorName}
                        alt={appt.doctorName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0B0F17] truncate">
                          {appt.doctorName}
                        </p>
                        <p className="text-xs text-[#4E5D73] tabular-nums">
                          {formatTime12h(appt.timeLabel)} · {appt.referenceCode}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(
                          '/app/assistant',
                          `I want to reschedule my appointment with ${appt.doctorName} on ${appt.fullDate}`,
                        )
                      }
                      className="rounded-full bg-white border border-[#DCE5F0] px-3 py-1.5 text-[11px] font-semibold text-[#0B0F17] hover:border-[#2FA5FF] whitespace-nowrap shrink-0"
                    >
                      Reschedule
                    </button>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-[#DCE5F0] bg-[#F4F7FB]/70 p-4 flex items-center justify-between gap-3">
                  <p className="text-xs text-[#4E5D73]">
                    No clinic visit scheduled for this date.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        '/app/assistant',
                        `Book an appointment on ${formatFullDateFromIso(selectedDateIso)}`,
                      )
                    }
                    className="rounded-full bg-white border border-[#DCE5F0] px-3 py-1.5 text-[11px] font-semibold text-[#0F7AE5] hover:border-[#2FA5FF] whitespace-nowrap shrink-0"
                  >
                    Book slot
                  </button>
                </div>
              )}
            </div>
          </article>

          {/* Our Doctors Directory Card */}
          <article className="care-card rounded-[24px] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B0F17]">
                  Our Doctors
                </h2>
                <p className="text-xs text-[#4E5D73]">
                  Select a specialist to inspect focus &amp; hours
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/app/doctors')}
                className="text-xs font-semibold text-[#2FA5FF] hover:text-[#0F7AE5]"
              >
                All slots
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              {CLINIC_DOCTORS.map((doc) => {
                const visual = getDoctorVisualByNameOrSlug(doc.slug);
                const active = anatomyFocus === visual.focusKey;
                return (
                  <button
                    key={doc.slug}
                    type="button"
                    onClick={() => setAnatomyFocus(visual.focusKey)}
                    className={`w-full rounded-2xl border p-3 flex items-center justify-between gap-3 text-left transition-all ${
                      active
                        ? 'border-[#2FA5FF] bg-[#E0F2FE]/40'
                        : 'border-[#DCE5F0] bg-[#F4F7FB] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <DoctorAvatar
                        doctorNameOrSlug={doc.slug}
                        alt={doc.name}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0B0F17] truncate">
                          {doc.name}
                        </p>
                        <p className="text-xs font-medium text-[#2FA5FF] truncate">
                          {doc.specialty}
                        </p>
                        <p className="text-[11px] text-[#4E5D73] tabular-nums">
                          {doc.workingDaysLabel} · {formatTime12h(doc.startHour)}–{formatTime12h(doc.endHour)}
                        </p>
                      </div>
                    </div>
                    <ArrowRight
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-[#2FA5FF]' : 'text-[#7B889C]'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </article>
        </motion.section>

        {/* CENTER COLUMN (4 cols): Interactive 3D Anatomical Clinical Stage */}
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.06 }}
          className="xl:col-span-4 flex flex-col gap-4"
        >
          <ClinicAnatomy3D
            activeFocus={anatomyFocus}
            onSelectFocus={setAnatomyFocus}
            heightClassName="h-[420px] sm:h-[480px] xl:h-[510px]"
          />

          <div className="care-card rounded-[20px] p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#2FA5FF]">
                {focusedDoctor ? focusedDoctor.specialty : 'Integrated Clinical Care'}
              </p>
              <p className="font-display text-sm font-bold text-[#0B0F17] truncate">
                {focusedDoctor
                  ? `${focusedDoctor.name} (${focusedDoctor.workingDaysLabel})`
                  : 'Select a doctor tab to inspect focus'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                focusedDoctor
                  ? onNavigate(
                      '/app/assistant',
                      `Check ${focusedDoctor.name} availability`,
                    )
                  : onNavigate('/app/doctors')
              }
              className="rounded-full bg-[#0B0F17] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] whitespace-nowrap shrink-0"
            >
              {focusedDoctor ? 'Ask AI' : 'View Doctors'}
            </button>
          </div>
        </motion.section>

        {/* RIGHT COLUMN (4 cols): Real Metrics + Tabib AI Concierge + Next Confirmed Visit */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="xl:col-span-4 flex flex-col gap-6"
        >
          {/* Real Clinic Metrics Trio */}
          <div className="grid grid-cols-3 gap-3" aria-label="Appointment summary">
            <article className="care-card rounded-[20px] p-4 flex flex-col justify-between">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0F7AE5] mb-3">
                <Calendar className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-2xl font-extrabold text-[#0B0F17] tabular-nums">
                  {loading ? '—' : upcoming.length}
                </p>
                <p className="text-[11px] font-medium text-[#4E5D73]">
                  Upcoming visits
                </p>
              </div>
            </article>

            <article className="care-card rounded-[20px] p-4 flex flex-col justify-between">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#16A34A] mb-3">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-2xl font-extrabold text-[#0B0F17] tabular-nums">
                  {loading ? '—' : completed.length}
                </p>
                <p className="text-[11px] font-medium text-[#4E5D73]">
                  Completed
                </p>
              </div>
            </article>

            <article className="care-card rounded-[20px] p-4 flex flex-col justify-between">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFEEDE] text-[#D97706] mb-3">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-2xl font-extrabold text-[#0B0F17] tabular-nums">
                  {loading ? '—' : pendingCount}
                </p>
                <p className="text-[11px] font-medium text-[#4E5D73]">
                  Pending confirm
                </p>
              </div>
            </article>
          </div>

          {/* Dark Obsidian Tabib AI Concierge Launchpad */}
          <article className="rounded-[24px] bg-[#0B0F17] text-white p-6 shadow-md">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#2FA5FF] text-white">
                  <Bot className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-white leading-tight">
                    Tabib AI Receptionist
                  </h2>
                  <p className="text-xs text-white/70">Online · Live PostgreSQL sync</p>
                </div>
              </div>
              <StatusBadge label="Online" tone="success" />
            </div>

            <p className="text-xs sm:text-sm text-white/80 leading-relaxed mb-4">
              Chat in English or Roman Urdu to book, reschedule, or check doctor availability with explicit confirmation.
            </p>

            <div className="flex flex-wrap gap-2 mb-5">
              <button
                type="button"
                onClick={() =>
                  onNavigate('/app/assistant', 'I want to reschedule my appointment')
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#2FA5FF]" aria-hidden="true" />
                <span>Reschedule visit</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/app/assistant', 'Book an appointment')}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[#2FA5FF]" aria-hidden="true" />
                <span>Book an appointment</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/app/assistant')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#2FA5FF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F7AE5] transition-colors"
            >
              <span>Start Conversation</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </article>

          {/* Next Confirmed Appointment Spotlight */}
          <article className="care-card rounded-[24px] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-lg font-bold text-[#0B0F17]">
                Next appointment
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('/app/appointments')}
                className="text-xs font-semibold text-[#2FA5FF] hover:text-[#0F7AE5]"
              >
                View all appointments
              </button>
            </div>

            {loading ? (
              <p className="text-sm text-[#4E5D73]">Loading your upcoming appointments...</p>
            ) : nextAppt ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-start gap-3.5">
                  <DoctorAvatar
                    doctorNameOrSlug={nextAppt.doctorName}
                    alt={nextAppt.doctorName}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-[#0B0F17]">
                        {nextAppt.doctorName}
                      </h3>
                      <StatusBadge
                        label={getAppointmentStatusLabel(nextAppt.status)}
                        tone={getAppointmentStatusTone(nextAppt.status)}
                      />
                    </div>
                    <p className="text-xs text-[#4E5D73] mt-0.5">
                      {nextAppt.doctorSpecialty} · ShifaCare Family Clinic
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#DCE5F0] bg-[#F4F7FB] p-3.5 grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div>
                    <span className="text-[#4E5D73] block">Date</span>
                    <span className="font-semibold text-[#0B0F17]">{nextAppt.fullDate}</span>
                  </div>
                  <div>
                    <span className="text-[#4E5D73] block">Time</span>
                    <span className="font-semibold text-[#0B0F17]">
                      {formatTime12h(nextAppt.timeLabel)}
                    </span>
                  </div>
                  <div className="col-span-2 pt-1 border-t border-[#DCE5F0] flex items-center justify-between">
                    <span className="text-[#4E5D73]">Reference</span>
                    <span className="font-mono font-semibold text-[#0F7AE5]">
                      {nextAppt.referenceCode}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        '/app/assistant',
                        `I want to reschedule my appointment with ${nextAppt.doctorName} on ${nextAppt.fullDate}`,
                      )
                    }
                    className="flex-1 rounded-full border border-[#DCE5F0] bg-white px-4 py-2 text-xs font-semibold text-[#0B0F17] hover:border-[#2FA5FF] transition-colors whitespace-nowrap"
                  >
                    Reschedule with AI
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/app/appointments')}
                    className="rounded-full bg-[#E0F2FE] px-4 py-2 text-xs font-semibold text-[#073B6B] hover:bg-[#BAE6FD] transition-colors whitespace-nowrap"
                  >
                    Details
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#DCE5F0] bg-[#F4F7FB] p-5 text-center">
                <p className="font-display text-sm font-bold text-[#0B0F17] mb-1">
                  No upcoming appointments
                </p>
                <p className="text-xs text-[#4E5D73] mb-4">
                  Ask Tabib AI or browse doctor hours to schedule your first visit.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/app/assistant', 'Book an appointment')}
                  className="rounded-full bg-[#2FA5FF] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0F7AE5]"
                >
                  Book with AI
                </button>
              </div>
            )}
          </article>
        </motion.section>
      </div>
    </main>
  );
};
