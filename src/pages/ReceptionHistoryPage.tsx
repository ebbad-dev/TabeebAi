import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, History, RefreshCw } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { formatTime12h } from '../shared/clinic';
import type { ChangeLogDTO, UserDTO } from '../shared/types';
import type { AppRoute } from '../components/AppShell';
import { StatusBadge } from '../components/StatusBadge';

interface ReceptionHistoryPageProps {
  user: UserDTO;
  refreshTick: number;
  onNavigate: (route: AppRoute) => void;
}

function formatAuditTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Karachi',
    });
  } catch {
    return iso;
  }
}

export const ReceptionHistoryPage: React.FC<ReceptionHistoryPageProps> = ({
  refreshTick,
  onNavigate,
}) => {
  const [history, setHistory] = useState<ChangeLogDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await api.getReceptionHistory();
      setHistory(res.history);
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError
          ? err.message
          : 'Unable to load appointment change history.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, refreshTick]);

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-6 sm:px-8 sm:py-8 pb-24 lg:pb-12 flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B0F17] tracking-tight mb-1">
            Appointment change history
          </h1>
          <p className="text-sm text-[#4E5D73]">
            Audit trail of every confirmed booking, reschedule, and cancellation.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('/reception')}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5F0] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#0B0F17] hover:bg-[#F4F7FB] whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to schedule</span>
          </button>

          <button
            type="button"
            onClick={loadHistory}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5F0] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#0B0F17] hover:bg-[#F4F7FB] whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#2FA5FF]" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {errorBanner && (
        <div
          role="alert"
          className="rounded-2xl border border-[#DC2626]/30 bg-[#FFEDEA] p-4 flex items-center gap-3 text-sm text-[#7F1D1D]"
        >
          <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{errorBanner}</span>
        </div>
      )}

      <section className="care-card rounded-[24px] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#4E5D73]">
            Loading change history...
          </div>
        ) : history.length === 0 ? (
          <div className="p-10 text-center flex flex-col items-center gap-2">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#E0F2FE] text-[#0F7AE5] mb-1">
              <History className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-bold text-[#0B0F17]">
              No changes recorded yet
            </h2>
            <p className="text-sm text-[#4E5D73] max-w-md">
              Confirmed bookings, reschedules, and cancellations made by patients will appear here automatically with full timestamps.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE5F0] bg-[#F4F7FB] text-[11px] font-bold uppercase tracking-wider text-[#4E5D73]">
                  <th className="py-3.5 px-4">Action</th>
                  <th className="py-3.5 px-4">Patient</th>
                  <th className="py-3.5 px-4">Doctor</th>
                  <th className="py-3.5 px-4">Previous slot</th>
                  <th className="py-3.5 px-4">New slot</th>
                  <th className="py-3.5 px-4">Changed by</th>
                  <th className="py-3.5 px-4">Recorded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE5F0] text-sm">
                {history.map((item) => {
                  const tone =
                    item.action === 'CANCELLED'
                      ? 'error'
                      : item.action === 'RESCHEDULED'
                        ? 'warning'
                        : 'success';

                  return (
                    <tr key={item.id} className="hover:bg-[#F4F7FB]/75 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusBadge
                          label={
                            item.action === 'BOOKED'
                              ? 'Booked'
                              : item.action === 'RESCHEDULED'
                                ? 'Rescheduled'
                                : 'Cancelled'
                          }
                          tone={tone}
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#0B0F17]">{item.patientName}</div>
                        <div className="font-mono text-xs text-[#0F7AE5]">
                          {item.referenceCode}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-semibold text-[#0B0F17]">{item.doctorName}</div>
                        <div className="text-xs text-[#4E5D73]">{item.doctorSpecialty}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#4E5D73] tabular-nums whitespace-nowrap">
                        {item.previousFullDate && item.previousTimeLabel
                          ? `${item.previousFullDate}, ${formatTime12h(item.previousTimeLabel)}`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold text-[#0B0F17] tabular-nums whitespace-nowrap">
                        {item.newFullDate && item.newTimeLabel
                          ? `${item.newFullDate}, ${formatTime12h(item.newTimeLabel)}`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#4E5D73]">
                        <div className="font-semibold text-[#0B0F17]">{item.changedByName}</div>
                        <div>{item.changedByRole === 'RECEPTION' ? 'Reception' : 'Patient'}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#4E5D73] tabular-nums whitespace-nowrap">
                        {formatAuditTimestamp(item.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
};
