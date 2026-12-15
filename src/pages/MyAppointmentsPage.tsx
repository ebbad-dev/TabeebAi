import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarPlus,
  Clock,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { api, ApiError } from '../lib/api';
import {
  addDaysToIsoDate,
  formatFullDateFromIso,
  formatTime12h,
  toKarachiParts,
} from '../shared/clinic';
import type {
  AppointmentDTO,
  ClinicMetaDTO,
  PendingActionDTO,
  SlotAvailabilityDTO,
  UserDTO,
} from '../shared/types';
import type { AppRoute } from '../components/AppShell';
import { ConfirmationCard, SuccessNotice } from '../components/ConfirmationCard';
import { DoctorAvatar } from '../components/DoctorAvatar';
import {
  StatusBadge,
  getAppointmentStatusLabel,
  getAppointmentStatusTone,
} from '../components/StatusBadge';

interface MyAppointmentsPageProps {
  user: UserDTO;
  clinicMeta: ClinicMetaDTO | null;
  onNavigate: (route: AppRoute, presetPrompt?: string) => void;
}

type AppointmentTab = 'UPCOMING' | 'PAST' | 'CANCELLED';

export const MyAppointmentsPage: React.FC<MyAppointmentsPageProps> = ({
  clinicMeta,
  onNavigate,
}) => {
  const [appointments, setAppointments] = useState<AppointmentDTO[]>([]);
  const [activePending, setActivePending] = useState<PendingActionDTO | null>(null);
  const [confirmedSuccess, setConfirmedSuccess] = useState<{
    appointment: AppointmentDTO;
    message: string;
  } | null>(null);

  const [tab, setTab] = useState<AppointmentTab>('UPCOMING');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentDTO | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>('2026-12-18');
  const [rescheduleAvailability, setRescheduleAvailability] =
    useState<SlotAvailabilityDTO | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  const clinicTodayIso = useMemo(() => {
    if (clinicMeta?.clinicNowIso) {
      return toKarachiParts(clinicMeta.clinicNowIso).isoDate;
    }
    return '2026-12-15';
  }, [clinicMeta]);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const data = await api.getMyAppointments();
      setAppointments(data.appointments);
      setActivePending(data.activePendingAction);
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : 'Unable to load your appointments.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const loadRescheduleSlots = useCallback(async (doctorId: string, dateIso: string) => {
    setLoadingSlots(true);
    setSelectedTime(null);
    try {
      const avail = await api.getDoctorAvailability(doctorId, dateIso);
      setRescheduleAvailability(avail);
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : 'Unable to check doctor availability.',
      );
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  const openRescheduleDrawer = (appt: AppointmentDTO) => {
    const initialDate =
      appt.dateIso >= clinicTodayIso ? appt.dateIso : addDaysToIsoDate(clinicTodayIso, 1);
    setRescheduleTarget(appt);
    setRescheduleDate(initialDate);
    setErrorBanner(null);
    setConfirmedSuccess(null);
    loadRescheduleSlots(appt.doctorId, initialDate);
  };

  const handleDateChange = (newDate: string) => {
    setRescheduleDate(newDate);
    if (rescheduleTarget && /^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
      loadRescheduleSlots(rescheduleTarget.doctorId, newDate);
    }
  };

  const handleProposeReschedule = async () => {
    if (!rescheduleTarget || !selectedTime || actionBusy) return;
    setActionBusy(true);
    setErrorBanner(null);
    try {
      const res = await api.proposeReschedule(
        rescheduleTarget.id,
        rescheduleDate,
        selectedTime,
      );
      setRescheduleTarget(null);
      setActivePending(res.pendingAction);
      setConfirmedSuccess(null);
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : 'Unable to prepare reschedule proposal.',
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleProposeCancel = async (appt: AppointmentDTO) => {
    if (actionBusy) return;
    setActionBusy(true);
    setErrorBanner(null);
    setConfirmedSuccess(null);
    try {
      const res = await api.proposeCancellation(appt.id);
      setActivePending(res.pendingAction);
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : 'Unable to prepare cancellation proposal.',
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmPending = async (actionId: string) => {
    if (actionBusy) return;
    setActionBusy(true);
    setErrorBanner(null);
    try {
      const res = await api.confirmPendingAction(actionId);
      setActivePending(null);
      setConfirmedSuccess({
        appointment: res.appointment,
        message: res.message,
      });
      await loadAppointments();
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : 'Unable to confirm appointment change.',
      );
      await loadAppointments();
    } finally {
      setActionBusy(false);
    }
  };

  const handleRejectPending = async (actionId: string) => {
    if (actionBusy) return;
    setActionBusy(true);
    setErrorBanner(null);
    try {
      await api.cancelPendingAction(actionId);
      setActivePending(null);
      await loadAppointments();
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : 'Unable to cancel pending action.',
      );
    } finally {
      setActionBusy(false);
    }
  };

  const upcomingList = useMemo(
    () => appointments.filter((a) => a.status === 'BOOKED'),
    [appointments],
  );
  const pastList = useMemo(
    () => appointments.filter((a) => a.status === 'COMPLETED'),
    [appointments],
  );
  const cancelledList = useMemo(
    () => appointments.filter((a) => a.status === 'CANCELLED'),
    [appointments],
  );

  const visibleList = useMemo(() => {
    const base =
      tab === 'UPCOMING' ? upcomingList : tab === 'PAST' ? pastList : cancelledList;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (a) =>
        a.doctorName.toLowerCase().includes(q) ||
        a.doctorSpecialty.toLowerCase().includes(q) ||
        a.fullDate.toLowerCase().includes(q) ||
        a.referenceCode.toLowerCase().includes(q),
    );
  }, [tab, upcomingList, pastList, cancelledList, searchQuery]);

  const quickDates = useMemo(
    () =>
      [0, 1, 2, 3, 4, 5, 6].map((offset) => {
        const iso = addDaysToIsoDate(clinicTodayIso, offset);
        return {
          iso,
          label: formatFullDateFromIso(iso).replace(/,\s+2026$/, ''),
        };
      }),
    [clinicTodayIso],
  );

  return (
    <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-6 sm:px-8 sm:py-8 pb-24 lg:pb-12 flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B0F17] tracking-tight mb-1">
            My appointments
          </h1>
          <p className="text-sm text-[#4E5D73]">
            Review your clinic visits, request changes, and confirm updates safely.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/app/assistant', 'Book an appointment')}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#2FA5FF] px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#2FA5FF]/25 hover:bg-[#0F7AE5] transition-colors whitespace-nowrap shrink-0"
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          <span>Book with AI</span>
        </button>
      </header>

      {errorBanner && (
        <div
          role="alert"
          className="rounded-2xl border border-[#DC2626]/30 bg-[#FFEDEA] p-4 flex items-center justify-between gap-4 text-sm text-[#7F1D1D]"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            aria-label="Dismiss error"
            className="rounded-lg p-1 hover:bg-white/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {activePending && activePending.status === 'PENDING' && (
        <ConfirmationCard
          pendingAction={activePending}
          busy={actionBusy}
          onConfirm={handleConfirmPending}
          onReject={handleRejectPending}
        />
      )}

      {confirmedSuccess && (
        <SuccessNotice
          appointment={confirmedSuccess.appointment}
          message={confirmedSuccess.message}
          onViewAppointments={() => setConfirmedSuccess(null)}
        />
      )}

      {/* Filter Tabs & Search */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div
          role="tablist"
          aria-label="Appointment status filter"
          className="inline-flex items-center gap-1 rounded-full border border-[#DCE5F0] bg-white p-1 self-start shadow-xs"
        >
          {(
            [
              { id: 'UPCOMING', label: 'Upcoming', count: upcomingList.length },
              { id: 'PAST', label: 'Past', count: pastList.length },
              { id: 'CANCELLED', label: 'Cancelled', count: cancelledList.length },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0B0F17] text-white'
                    : 'text-[#4E5D73] hover:text-[#0B0F17]'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`tabular-nums text-xs ${
                    active ? 'text-[#2FA5FF]' : 'text-[#4E5D73]'
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor="appointments-search" className="sr-only">
            Search appointments
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7B889C]"
            aria-hidden="true"
          />
          <input
            id="appointments-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search doctor, date, or ref..."
            className="w-full rounded-full border border-[#DCE5F0] bg-white pl-10 pr-4 py-2.5 text-sm text-[#0B0F17] placeholder:text-[#7B889C] focus:border-[#2FA5FF] focus:outline-none focus:ring-2 focus:ring-[#2FA5FF]/20"
          />
        </div>
      </section>

      {/* Appointment List */}
      {loading ? (
        <div className="care-card rounded-[24px] p-8 text-center text-sm text-[#4E5D73]">
          Loading your appointments...
        </div>
      ) : visibleList.length === 0 ? (
        <article className="care-card rounded-[24px] p-10 text-center">
          <h2 className="font-display text-lg font-bold text-[#0B0F17] mb-1">
            No {tab.toLowerCase()} appointments
          </h2>
          <p className="text-sm text-[#4E5D73] mb-5">
            {searchQuery
              ? 'No appointments match your search query.'
              : tab === 'UPCOMING'
                ? 'You currently have no scheduled visits. Book an appointment using Tabib AI or browse our doctors.'
                : 'No records found in this category.'}
          </p>
          {tab === 'UPCOMING' && !searchQuery && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/app/assistant', 'Book an appointment')}
                className="rounded-full bg-[#2FA5FF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F7AE5]"
              >
                Book with AI
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/app/doctors')}
                className="rounded-full border border-[#DCE5F0] bg-white px-5 py-2.5 text-sm font-semibold text-[#0B0F17] hover:bg-[#F4F7FB]"
              >
                Browse doctors
              </button>
            </div>
          )}
        </article>
      ) : (
        <div className="flex flex-col gap-4">
          {visibleList.map((appt, idx) => (
            <motion.article
              key={appt.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.04 }}
              data-testid={`appointment-card-${appt.referenceCode}`}
              className="care-card rounded-[24px] p-6"
            >
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
                <div className="flex items-start gap-4">
                  <DoctorAvatar
                    doctorNameOrSlug={appt.doctorName}
                    alt={appt.doctorName}
                    size="lg"
                  />

                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-lg font-bold text-[#0B0F17]">
                        {appt.doctorName}
                      </h2>
                      <StatusBadge
                        label={getAppointmentStatusLabel(appt.status)}
                        tone={getAppointmentStatusTone(appt.status)}
                      />
                    </div>
                    <p className="text-sm text-[#4E5D73]">
                      {appt.doctorSpecialty} · ShifaCare Family Clinic
                    </p>
                    <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-[#0B0F17] tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-[#2FA5FF]" aria-hidden="true" />
                        {appt.fullDate}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-[#2FA5FF]" aria-hidden="true" />
                        {formatTime12h(appt.timeLabel)}
                      </span>
                      <span className="font-mono text-xs text-[#4E5D73]">
                        Ref: {appt.referenceCode}
                      </span>
                    </div>
                  </div>
                </div>

                {appt.status === 'BOOKED' && (
                  <footer className="flex flex-wrap items-center gap-2.5 md:justify-end">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => openRescheduleDrawer(appt)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5F0] bg-[#F4F7FB] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0B0F17] hover:border-[#2FA5FF] hover:bg-[#E0F2FE]/50 transition-colors whitespace-nowrap"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-[#2FA5FF]" aria-hidden="true" />
                      <span>Reschedule</span>
                    </button>

                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleProposeCancel(appt)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#DC2626]/25 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#7F1D1D] hover:bg-[#FFEDEA] transition-colors whitespace-nowrap"
                    >
                      <span>Cancel</span>
                    </button>
                  </footer>
                )}
              </div>
            </motion.article>
          ))}
        </div>
      )}

      {/* Reschedule Slot Picker Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F17]/55 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reschedule-modal-title"
            className="w-full max-w-lg rounded-[24px] border border-[#DCE5F0] bg-white p-6 shadow-xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto"
          >
            <header className="flex items-start justify-between gap-4 border-b border-[#DCE5F0] pb-4">
              <div>
                <h2
                  id="reschedule-modal-title"
                  className="font-display text-lg font-bold text-[#0B0F17]"
                >
                  Reschedule {rescheduleTarget.doctorName}
                </h2>
                <p className="text-xs text-[#4E5D73] mt-0.5 tabular-nums">
                  Current: {rescheduleTarget.fullDate} at{' '}
                  {formatTime12h(rescheduleTarget.timeLabel)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close reschedule picker"
                onClick={() => setRescheduleTarget(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#4E5D73] hover:bg-[#F4F7FB]"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex flex-col gap-3">
              <label
                htmlFor="reschedule-date-input"
                className="text-xs font-semibold text-[#4E5D73]"
              >
                Choose a new date
              </label>
              <div className="flex flex-wrap gap-1.5">
                {quickDates.map((d) => (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => handleDateChange(d.iso)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      rescheduleDate === d.iso
                        ? 'border-[#0B0F17] bg-[#0B0F17] text-white'
                        : 'border-[#DCE5F0] bg-[#F4F7FB] text-[#4E5D73] hover:text-[#0B0F17]'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <input
                id="reschedule-date-input"
                type="date"
                value={rescheduleDate}
                min={clinicTodayIso}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB] px-3.5 py-2 text-sm text-[#0B0F17] focus:border-[#2FA5FF] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-[#4E5D73]">
                Available 30-minute slots
              </span>

              {loadingSlots ? (
                <div className="rounded-2xl border border-[#DCE5F0] bg-[#F4F7FB] p-4 text-sm text-[#4E5D73]">
                  Checking {rescheduleTarget.doctorName}&apos;s availability...
                </div>
              ) : !rescheduleAvailability ? null : !rescheduleAvailability.isClinicOpen ||
                !rescheduleAvailability.isDoctorWorking ||
                rescheduleAvailability.availableSlots.length === 0 ? (
                <div className="rounded-2xl border border-[#DCE5F0] bg-[#F4F7FB] p-4 text-sm text-[#4E5D73]">
                  {rescheduleAvailability.unavailableReason ||
                    'No slots available on this date.'}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {rescheduleAvailability.slots.map((slot) => {
                    const isCurrent =
                      rescheduleDate === rescheduleTarget.dateIso &&
                      slot.timeHHMM === rescheduleTarget.timeLabel;
                    const disabled = !slot.available || isCurrent;
                    const selected = selectedTime === slot.timeHHMM;
                    return (
                      <button
                        key={slot.timeHHMM}
                        type="button"
                        disabled={disabled}
                        onClick={() => setSelectedTime(slot.timeHHMM)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold tabular-nums transition-colors ${
                          selected
                            ? 'border-[#2FA5FF] bg-[#2FA5FF] text-white'
                            : disabled
                              ? 'border-[#DCE5F0] bg-[#F4F7FB] text-[#94A3B8] line-through cursor-not-allowed'
                              : 'border-[#DCE5F0] bg-white text-[#0B0F17] hover:border-[#2FA5FF]'
                        }`}
                      >
                        {formatTime12h(slot.timeHHMM)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <footer className="flex items-center justify-end gap-3 border-t border-[#DCE5F0] pt-4">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-full border border-[#DCE5F0] bg-white px-4 py-2 text-sm font-semibold text-[#0B0F17] hover:bg-[#F4F7FB]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedTime || actionBusy}
                onClick={handleProposeReschedule}
                className="rounded-full bg-[#0B0F17] px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-[#1E293B] disabled:opacity-50"
              >
                {actionBusy ? 'Preparing...' : 'Review change'}
              </button>
            </footer>
          </div>
        </div>
      )}
    </main>
  );
};
