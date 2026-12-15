import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  CalendarX2,
  CheckCircle2,
  Clock,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { CONFIRMATION_NOTICE, formatTime12h } from '../shared/clinic';
import type { AlternativeSlotDTO, AppointmentDTO, PendingActionDTO } from '../shared/types';
import { StatusBadge } from './StatusBadge';

interface ConfirmationCardProps {
  pendingAction: PendingActionDTO;
  busy: boolean;
  onConfirm: (actionId: string) => void;
  onReject: (actionId: string) => void;
}

export const ConfirmationCard: React.FC<ConfirmationCardProps> = ({
  pendingAction,
  busy,
  onConfirm,
  onReject,
}) => {
  const isReschedule = pendingAction.actionType === 'RESCHEDULE';
  const isCancel = pendingAction.actionType === 'CANCEL';
  const isBook = pendingAction.actionType === 'BOOK';

  const title = isReschedule
    ? 'Appointment rescheduling'
    : isCancel
      ? 'Appointment cancellation'
      : 'New appointment booking';

  const subtitle = isReschedule
    ? 'Review your current and proposed appointment details'
    : isCancel
      ? 'Confirm cancelling this clinic visit'
      : 'Review the proposed appointment details';

  const icon = isReschedule ? (
    <RefreshCw className="h-[18px] w-[18px]" />
  ) : isCancel ? (
    <CalendarX2 className="h-[18px] w-[18px]" />
  ) : (
    <CalendarPlus className="h-[18px] w-[18px]" />
  );

  if (pendingAction.status === 'EXPIRED') {
    return (
      <article className="care-card rounded-[20px] p-6">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFEDEA] text-[#7F1D1D]">
            <Clock className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div className="flex-1">
            <div className="flex items-center justify-between gap-2 mb-1">
              <h3 className="font-display text-base font-bold text-[#0B0F17]">
                Confirmation window expired
              </h3>
              <StatusBadge label="Expired" tone="error" />
            </div>
            <p className="text-sm text-[#4E5D73]">
              This proposal expired before confirmation. Your existing appointments remain unchanged.
            </p>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="care-card rounded-[22px] p-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-[#DCE5F0]">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${
              isCancel
                ? 'bg-[#FFEDEA] text-[#7F1D1D]'
                : 'bg-[#E0F2FE] text-[#0F7AE5]'
            }`}
            aria-hidden="true"
          >
            {icon}
          </span>
          <div>
            <h3 className="font-display text-lg font-bold text-[#0B0F17]">{title}</h3>
            <p className="text-xs text-[#4E5D73]">{subtitle}</p>
          </div>
        </div>
        <StatusBadge label="Awaiting confirmation" tone="warning" />
      </header>

      {isReschedule ? (
        <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-center mb-5">
          <div className="md:col-span-5 rounded-2xl border border-[#DCE5F0] bg-[#F4F7FB] p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#4E5D73] block mb-2">
              Current appointment
            </span>
            <p className="font-display text-base font-bold text-[#0B0F17]">
              {pendingAction.oldDoctorName || pendingAction.doctorName}
            </p>
            <p className="text-xs text-[#4E5D73] mb-3">
              {pendingAction.oldDoctorSpecialty || pendingAction.doctorSpecialty}
            </p>
            <div className="flex flex-col gap-1 text-sm text-[#4E5D73] tabular-nums">
              <span>{pendingAction.oldFullDate}</span>
              <span>
                {pendingAction.oldTimeLabel
                  ? formatTime12h(pendingAction.oldTimeLabel)
                  : ''}
              </span>
            </div>
          </div>

          <div className="md:col-span-1 flex items-center justify-center">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#E0F2FE] text-[#0F7AE5]">
              <ArrowRight className="h-4 w-4 md:rotate-0 rotate-90" aria-hidden="true" />
            </span>
          </div>

          <div className="md:col-span-5 rounded-2xl border border-[#2FA5FF] bg-[#E0F2FE]/40 p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0F7AE5]">
                Proposed appointment
              </span>
              <span className="text-xs font-semibold text-[#065F46]">Available</span>
            </div>
            <p className="font-display text-base font-bold text-[#0B0F17]">
              {pendingAction.doctorName}
            </p>
            <p className="text-xs text-[#4E5D73] mb-3">{pendingAction.doctorSpecialty}</p>
            <div className="flex flex-col gap-1 text-sm font-semibold text-[#0B0F17] tabular-nums">
              <span>{pendingAction.proposedFullDate}</span>
              <span>
                {pendingAction.proposedTimeLabel
                  ? formatTime12h(pendingAction.proposedTimeLabel)
                  : ''}
              </span>
            </div>
          </div>
        </div>
      ) : isBook ? (
        <div className="rounded-2xl border border-[#2FA5FF] bg-[#E0F2FE]/40 p-4 mb-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0F7AE5]">
              Proposed appointment
            </span>
            <span className="text-xs font-semibold text-[#065F46]">Available</span>
          </div>
          <p className="font-display text-base font-bold text-[#0B0F17]">
            {pendingAction.doctorName}
          </p>
          <p className="text-xs text-[#4E5D73] mb-3">{pendingAction.doctorSpecialty}</p>
          <div className="flex flex-wrap items-center gap-4 text-sm font-semibold text-[#0B0F17] tabular-nums">
            <span>{pendingAction.proposedFullDate}</span>
            <span>
              {pendingAction.proposedTimeLabel
                ? formatTime12h(pendingAction.proposedTimeLabel)
                : ''}
            </span>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#DCE5F0] bg-[#F4F7FB] p-4 mb-5">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#4E5D73] block mb-2">
            Appointment to cancel
          </span>
          <p className="font-display text-base font-bold text-[#0B0F17]">
            {pendingAction.oldDoctorName || pendingAction.doctorName}
          </p>
          <p className="text-xs text-[#4E5D73] mb-3">
            {pendingAction.oldDoctorSpecialty || pendingAction.doctorSpecialty}
          </p>
          <div className="flex flex-wrap items-center gap-4 text-sm text-[#0B0F17] tabular-nums">
            <span>{pendingAction.oldFullDate}</span>
            <span>
              {pendingAction.oldTimeLabel
                ? formatTime12h(pendingAction.oldTimeLabel)
                : ''}
            </span>
          </div>
        </div>
      )}

      <footer className="flex flex-col gap-3 pt-4 border-t border-[#DCE5F0]">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => onConfirm(pendingAction.id)}
            className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-opacity duration-150 disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 ${
              isCancel
                ? 'bg-[#DC2626] hover:opacity-95 focus-visible:outline-[#DC2626]'
                : 'bg-[#0B0F17] hover:bg-[#1E293B] focus-visible:outline-[#0B0F17]'
            }`}
          >
            {busy
              ? 'Saving...'
              : isCancel
                ? 'Confirm cancellation'
                : isBook
                  ? 'Confirm booking'
                  : 'Confirm change'}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => onReject(pendingAction.id)}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[#DCE5F0] bg-white px-5 py-2.5 text-sm font-semibold text-[#0B0F17] hover:bg-[#F4F7FB] transition-colors duration-150 disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2FA5FF]"
          >
            Keep current appointment
          </button>
        </div>

        <p className="flex items-center gap-1.5 text-xs text-[#4E5D73]">
          <Lock className="h-3.5 w-3.5 text-[#2FA5FF] shrink-0" aria-hidden="true" />
          <span>{CONFIRMATION_NOTICE}</span>
        </p>
      </footer>
    </article>
  );
};

interface AlternativeSlotListProps {
  alternatives: AlternativeSlotDTO[];
  busy: boolean;
  onSelect: (slot: AlternativeSlotDTO) => void;
}

export const AlternativeSlotList: React.FC<AlternativeSlotListProps> = ({
  alternatives,
  busy,
  onSelect,
}) => {
  if (alternatives.length === 0) return null;

  return (
    <article className="care-card rounded-[22px] p-6">
      <div className="mb-4">
        <h3 className="font-display text-base font-bold text-[#0B0F17]">
          Available alternative slots
        </h3>
        <p className="text-xs text-[#4E5D73]">
          Select an open slot below to review and confirm your appointment.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
        {alternatives.slice(0, 3).map((slot, index) => (
          <div
            key={`${slot.doctorId}-${slot.startAt}`}
            className="flex flex-col justify-between rounded-2xl border border-[#DCE5F0] bg-[#F4F7FB] p-4"
          >
            <div className="mb-3">
              <span className="text-xs font-semibold text-[#0F7AE5] block mb-1">
                Option {String.fromCharCode(65 + index)}
              </span>
              <p className="text-sm font-bold text-[#0B0F17] tabular-nums">
                {slot.fullDate}
              </p>
              <p className="text-sm text-[#4E5D73] tabular-nums">
                {formatTime12h(slot.timeHHMM)}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => onSelect(slot)}
              className="w-full rounded-full border border-[#2FA5FF] bg-white px-3 py-2 text-xs font-semibold text-[#0F7AE5] hover:bg-[#2FA5FF] hover:text-white transition-colors duration-150 disabled:opacity-60 whitespace-nowrap"
            >
              Select
            </button>
          </div>
        ))}
      </div>

      <p className="text-xs text-[#4E5D73]">
        Selecting an alternative opens a confirmation step — your appointment is not changed until you confirm.
      </p>
    </article>
  );
};

interface SuccessNoticeProps {
  appointment: AppointmentDTO;
  message: string;
  onViewAppointments: () => void;
}

export const SuccessNotice: React.FC<SuccessNoticeProps> = ({
  appointment,
  message,
  onViewAppointments,
}) => {
  const isCancelled = appointment.status === 'CANCELLED';

  return (
    <article className="care-card rounded-[22px] border-[#16A34A]/60 p-6">
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#065F46]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="flex-1">
          <h3 className="font-display text-lg font-bold text-[#0B0F17] mb-1">
            {isCancelled ? 'Appointment cancelled' : 'Appointment confirmed'}
          </h3>
          <p className="text-sm text-[#4E5D73] mb-4">{message}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-[#DCE5F0] bg-[#F4F7FB] p-4 mb-5">
            <div>
              <span className="text-xs text-[#4E5D73] block">Doctor</span>
              <span className="text-sm font-bold text-[#0B0F17]">
                {appointment.doctorName}
              </span>
            </div>
            <div>
              <span className="text-xs text-[#4E5D73] block">Appointment reference</span>
              <span className="font-mono text-xs font-semibold text-[#0F7AE5]">
                {appointment.referenceCode}
              </span>
            </div>
            <div>
              <span className="text-xs text-[#4E5D73] block">Date</span>
              <span className="text-sm text-[#0B0F17] tabular-nums">
                {appointment.fullDate}
              </span>
            </div>
            <div>
              <span className="text-xs text-[#4E5D73] block">Time</span>
              <span className="text-sm text-[#0B0F17] tabular-nums">
                {formatTime12h(appointment.timeLabel)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onViewAppointments}
            className="inline-flex items-center gap-2 rounded-full bg-[#0B0F17] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#1E293B] whitespace-nowrap"
          >
            <span>View appointments</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
};

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel,
  busy = false,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F17]/55 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="w-full max-w-md rounded-[24px] border border-[#DCE5F0] bg-white p-6 shadow-xl"
      >
        <div className="flex items-start gap-3 mb-4">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFEDEA] text-[#7F1D1D]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="confirm-dialog-title"
              className="font-display text-lg font-bold text-[#0B0F17] mb-1"
            >
              {title}
            </h2>
            <p className="text-sm text-[#4E5D73]">{description}</p>
          </div>
        </div>
        <footer className="flex items-center justify-end gap-3 pt-4 border-t border-[#DCE5F0]">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-full border border-[#DCE5F0] bg-white px-4 py-2 text-sm font-semibold text-[#0B0F17] hover:bg-[#F4F7FB] whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="rounded-full bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
          >
            {busy ? 'Resetting...' : confirmLabel}
          </button>
        </footer>
      </div>
    </div>
  );
};
