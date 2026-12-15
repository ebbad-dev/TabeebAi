import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Clock,
  MessageSquare,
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
  DoctorDTO,
  PendingActionDTO,
  SlotAvailabilityDTO,
  UserDTO,
} from '../shared/types';
import type { AppRoute } from '../components/AppShell';
import { ConfirmationCard, SuccessNotice } from '../components/ConfirmationCard';
import { DoctorAvatar } from '../components/DoctorAvatar';

interface DoctorsPageProps {
  user: UserDTO;
  clinicMeta: ClinicMetaDTO | null;
  onNavigate: (route: AppRoute, presetPrompt?: string) => void;
}

export const DoctorsPage: React.FC<DoctorsPageProps> = ({
  clinicMeta,
  onNavigate,
}) => {
  const clinicTodayIso = useMemo(() => {
    if (clinicMeta?.clinicNowIso) {
      return toKarachiParts(clinicMeta.clinicNowIso).isoDate;
    }
    return '2026-12-15';
  }, [clinicMeta]);

  const [doctors, setDoctors] = useState<DoctorDTO[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(clinicTodayIso);
  const [availabilityMap, setAvailabilityMap] = useState<
    Record<string, SlotAvailabilityDTO>
  >({});
  const [activePending, setActivePending] = useState<PendingActionDTO | null>(null);
  const [confirmedSuccess, setConfirmedSuccess] = useState<{
    appointment: AppointmentDTO;
    message: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadAvailabilityForAll = useCallback(
    async (docs: DoctorDTO[], dateIso: string) => {
      setLoadingSlots(true);
      try {
        const entries = await Promise.all(
          docs.map(async (doc) => {
            const avail = await api.getDoctorAvailability(doc.id, dateIso);
            return [doc.id, avail] as const;
          }),
        );
        setAvailabilityMap(Object.fromEntries(entries));
      } catch (err) {
        setErrorBanner(
          err instanceof ApiError ? err.message : 'Unable to load doctor availability.',
        );
      } finally {
        setLoadingSlots(false);
      }
    },
    [],
  );

  const initPage = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [{ doctors: docs }, myData] = await Promise.all([
        api.listDoctors(),
        api.getMyAppointments(),
      ]);
      setDoctors(docs);
      setActivePending(myData.activePendingAction);
      await loadAvailabilityForAll(docs, selectedDate);
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : 'Unable to load doctors roster.',
      );
    } finally {
      setLoading(false);
    }
  }, [loadAvailabilityForAll, selectedDate]);

  useEffect(() => {
    initPage();
  }, [initPage]);

  const handleSelectDate = (dateIso: string) => {
    setSelectedDate(dateIso);
    if (doctors.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
      loadAvailabilityForAll(doctors, dateIso);
    }
  };

  const handleProposeSlot = async (doctor: DoctorDTO, timeHHMM: string) => {
    if (actionBusy) return;
    setActionBusy(true);
    setErrorBanner(null);
    setConfirmedSuccess(null);
    try {
      const res = await api.proposeBooking(doctor.id, selectedDate, timeHHMM);
      setActivePending(res.pendingAction);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : 'Unable to prepare booking proposal.',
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
      await loadAvailabilityForAll(doctors, selectedDate);
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : 'Unable to confirm appointment.',
      );
      await loadAvailabilityForAll(doctors, selectedDate);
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
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError ? err.message : 'Unable to cancel proposal.',
      );
    } finally {
      setActionBusy(false);
    }
  };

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
    <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 py-6 sm:px-8 sm:py-8 pb-24 lg:pb-12 flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B0F17] tracking-tight mb-1">
            Clinic doctors &amp; availability
          </h1>
          <p className="text-sm text-[#4E5D73]">
            ShifaCare Family Clinic operates Monday to Friday with 30-minute consultation slots.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/app/assistant')}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0B0F17] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0"
        >
          <MessageSquare className="h-4 w-4 text-[#2FA5FF]" aria-hidden="true" />
          <span>Ask AI Assistant</span>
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
          onViewAppointments={() => onNavigate('/app/appointments')}
        />
      )}

      {/* Date Selector Bar */}
      <section className="care-card rounded-[24px] p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-[#4E5D73]">
            Check availability for date
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {quickDates.map((d) => (
              <button
                key={d.iso}
                type="button"
                onClick={() => handleSelectDate(d.iso)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                  selectedDate === d.iso
                    ? 'border-[#0B0F17] bg-[#0B0F17] text-white'
                    : 'border-[#DCE5F0] bg-[#F4F7FB] text-[#0B0F17] hover:border-[#2FA5FF]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5 sm:w-52">
          <label htmlFor="doctors-date-picker" className="text-xs font-semibold text-[#4E5D73]">
            Or pick any date
          </label>
          <input
            id="doctors-date-picker"
            type="date"
            value={selectedDate}
            min={clinicTodayIso}
            onChange={(e) => handleSelectDate(e.target.value)}
            className="rounded-xl border border-[#DCE5F0] bg-[#F4F7FB] px-3 py-2 text-sm text-[#0B0F17] focus:border-[#2FA5FF] focus:bg-white focus:outline-none"
          />
        </div>
      </section>

      {loading ? (
        <div className="care-card rounded-[24px] p-8 text-center text-sm text-[#4E5D73]">
          Loading clinic doctors...
        </div>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {doctors.map((doctor, idx) => {
            const avail = availabilityMap[doctor.id];
            return (
              <motion.article
                key={doctor.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className="care-card rounded-[24px] p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-start gap-3.5 pb-4 mb-4 border-b border-[#DCE5F0]">
                    <DoctorAvatar
                      doctorNameOrSlug={doctor.slug}
                      alt={doctor.name}
                      size="lg"
                    />
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0B0F17]">
                        {doctor.name}
                      </h2>
                      <p className="text-sm font-semibold text-[#2FA5FF]">
                        {doctor.specialty}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 text-xs text-[#4E5D73] mb-5">
                    <span className="inline-flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-[#2FA5FF]" aria-hidden="true" />
                      {doctor.workingDaysLabel}
                    </span>
                    <span className="inline-flex items-center gap-2 tabular-nums">
                      <Clock className="h-3.5 w-3.5 text-[#2FA5FF]" aria-hidden="true" />
                      {formatTime12h(doctor.startHour)} – {formatTime12h(doctor.endHour)} ({doctor.slotMinutes} min slots)
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wide text-[#4E5D73] mb-2.5 tabular-nums">
                      Slots on {formatFullDateFromIso(selectedDate)}
                    </h3>

                    {loadingSlots || !avail ? (
                      <p className="text-xs text-[#4E5D73]">Checking schedule...</p>
                    ) : !avail.isClinicOpen || !avail.isDoctorWorking ? (
                      <div className="rounded-2xl border border-[#DCE5F0] bg-[#F4F7FB] p-3.5 text-xs text-[#4E5D73] leading-relaxed">
                        {avail.unavailableReason}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {avail.slots.map((slot) => (
                          <button
                            key={slot.timeHHMM}
                            type="button"
                            disabled={!slot.available || actionBusy}
                            onClick={() => handleProposeSlot(doctor, slot.timeHHMM)}
                            className={`rounded-xl border px-3 py-2 text-xs font-semibold tabular-nums transition-colors ${
                              slot.available
                                ? 'border-[#2FA5FF]/40 bg-[#E0F2FE]/55 text-[#073B6B] hover:bg-[#2FA5FF] hover:text-white'
                                : 'border-[#DCE5F0] bg-[#F4F7FB] text-[#94A3B8] line-through cursor-not-allowed'
                            }`}
                          >
                            {formatTime12h(slot.timeHHMM)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <footer className="pt-4 border-t border-[#DCE5F0]">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(
                        '/app/assistant',
                        `Check ${doctor.name} availability on ${formatFullDateFromIso(selectedDate)}`,
                      )
                    }
                    className="w-full rounded-full border border-[#DCE5F0] bg-[#F4F7FB] px-4 py-2 text-xs font-semibold text-[#0B0F17] hover:border-[#2FA5FF] hover:bg-white transition-colors"
                  >
                    Ask AI about {doctor.name}
                  </button>
                </footer>
              </motion.article>
            );
          })}
        </section>
      )}
    </main>
  );
};
