import React from 'react';

type StatusTone = 'success' | 'warning' | 'error' | 'primary' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
}

const TONE_MAP: Record<StatusTone, string> = {
  success: 'bg-[#DCFCE7] text-[#065F46]',
  warning: 'bg-[#FFEEDE] text-[#7C2D12]',
  error: 'bg-[#FFEDEA] text-[#7F1D1D]',
  primary: 'bg-[#E0F2FE] text-[#073B6B]',
  neutral: 'bg-[#F4F7FB] text-[#4E5D73] border border-[#DCE5F0]',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ label, tone = 'neutral' }) => {
  return (
    <span
      role="status"
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${TONE_MAP[tone]}`}
    >
      {label}
    </span>
  );
};

export function getAppointmentStatusTone(status: string): StatusTone {
  if (status === 'BOOKED') return 'success';
  if (status === 'COMPLETED') return 'primary';
  if (status === 'CANCELLED') return 'error';
  return 'neutral';
}

export function getAppointmentStatusLabel(status: string): string {
  if (status === 'BOOKED') return 'Confirmed';
  if (status === 'COMPLETED') return 'Completed';
  if (status === 'CANCELLED') return 'Cancelled';
  return status;
}
