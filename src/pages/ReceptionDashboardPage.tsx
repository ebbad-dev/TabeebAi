import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  CalendarDays,
  CalendarX2,
  RefreshCw,
  RotateCcw,
  Search,
  Stethoscope,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { formatTime12h } from '../shared/clinic';
import type { AppointmentDTO, DoctorDTO, UserDTO } from '../shared/types';
import type { AppRoute } from '../components/AppShell';
import {
  StatusBadge,
  getAppointmentStatusLabel,
  getAppointmentStatusTone,
} from '../components/StatusBadge';

interface ReceptionDashboardPageProps {
  user: UserDTO;
  refreshTick: number;
  onOpenReset: () => void;
  onNavigate: (route: AppRoute) => void;
}

export const ReceptionDashboardPage: React.FC<ReceptionDashboardPageProps> = ({
  refreshTick,
  onOpenReset,
  onNavigate,
}) => {
  const [appointments, setAppointments] = useState<AppointmentDTO[]>([]);
  const [doctors, setDoctors] = useState<DoctorDTO[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    booked: 0,
    cancelled: 0,
    completed: 0,
    doctorsCount: 3,
  });

  const [doctorId, setDoctorId] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadDoctors = useCallback(async () => {
    try {
      const res = await api.listDoctors();
      setDoctors(res.doctors);
    } catch {
      // Handled by main fetch
    }
  }, []);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await api.getReceptionAppointments({
        doctorId,
        date: dateFilter || 'all',
        status: statusFilter,
        search,
      });
      setAppointments(res.appointments);
      setSummary(res.summary);
    } catch (err) {
      setErrorBanner(
        err instanceof ApiError
          ? err.message
          : 'Unable to load clinic appointments.',
      );
    } finally {
      setLoading(false);
    }
  }, [doctorId, dateFilter, statusFilter, search]);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments, refreshTick]);

  const handleResetFilters = () => {
    setDoctorId('all');
    setDateFilter('');
    setStatusFilter('all');
    setSearch('');
  };

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-6 sm:px-8 sm:py-8 pb-24 lg:pb-12 flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B0F17] tracking-tight mb-1">
            Reception dashboard
          </h1>
          <p className="text-sm text-[#4E5D73]">
            Live overview of all ShifaCare Family Clinic appointments and schedules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadAppointments}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5F0] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#0B0F17] hover:bg-[#F4F7FB] whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#2FA5FF]" aria-hidden="true" />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/reception/history')}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5F0] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#0B0F17] hover:bg-[#F4F7FB] whitespace-nowrap"
          >
            <span>Change history</span>
          </button>

          <button
            type="button"
            onClick={onOpenReset}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DC2626]/30 bg-[#FFEDEA] px-4 py-2 text-xs sm:text-sm font-semibold text-[#7F1D1D] hover:bg-[#DC2626] hover:text-white transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset demo data</span>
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

      {/* 4 Summary Metric Cards */}
      <section aria-label="Clinic summary metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <article className="care-card rounded-[22px] p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-semibold text-[#4E5D73]">Total appointments</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0F7AE5]">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B0F17] tabular-nums">
            {summary.total}
          </p>
        </article>

        <article className="care-card rounded-[22px] p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-semibold text-[#4E5D73]">Booked</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#16A34A]">
              <CalendarCheck className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B0F17] tabular-nums">
            {summary.booked}
          </p>
        </article>

        <article className="care-card rounded-[22px] p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-semibold text-[#4E5D73]">Cancelled</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFEDEA] text-[#7F1D1D]">
              <CalendarX2 className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B0F17] tabular-nums">
            {summary.cancelled}
          </p>
        </article>

        <article className="care-card rounded-[22px] p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-semibold text-[#4E5D73]">Doctors</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4F7FB] text-[#0B0F17]">
              <Stethoscope className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B0F17] tabular-nums">
            {summary.doctorsCount}
          </p>
        </article>
      </section>

      {/* Filter Bar */}
      <section className="care-card rounded-[24px] p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="lg:col-span-2">
            <label htmlFor="reception-search" className="block text-xs font-semibold text-[#4E5D73] mb-1">
              Search patient or reference
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7B889C]"
                aria-hidden="true"
              />
              <input
                id="reception-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Patient name, doctor, or TAB-2026..."
                className="w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB] pl-9 pr-3 py-2 text-sm text-[#0B0F17] placeholder:text-[#7B889C] focus:border-[#2FA5FF] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reception-doctor-filter" className="block text-xs font-semibold text-[#4E5D73] mb-1">
              Doctor
            </label>
            <select
              id="reception-doctor-filter"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB] px-3 py-2 text-sm text-[#0B0F17] focus:border-[#2FA5FF] focus:bg-white focus:outline-none"
            >
              <option value="all">All doctors</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="reception-date-filter" className="block text-xs font-semibold text-[#4E5D73] mb-1">
              Appointment date
            </label>
            <input
              id="reception-date-filter"
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB] px-3 py-2 text-sm text-[#0B0F17] focus:border-[#2FA5FF] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label htmlFor="reception-status-filter" className="block text-xs font-semibold text-[#4E5D73] mb-1">
                Status
              </label>
              <select
                id="reception-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB] px-3 py-2 text-sm text-[#0B0F17] focus:border-[#2FA5FF] focus:bg-white focus:outline-none"
              >
                <option value="all">All</option>
                <option value="BOOKED">Booked</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>

            {(doctorId !== 'all' || dateFilter || statusFilter !== 'all' || search) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 rounded-full border border-[#DCE5F0] bg-white px-3 py-2 text-xs font-semibold text-[#4E5D73] hover:text-[#0B0F17] whitespace-nowrap"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Appointments Table (widened container + compact padding so Reference column never clips at 1440px) */}
      <section className="care-card rounded-[24px] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#4E5D73]">
            Loading clinic schedule...
          </div>
        ) : appointments.length === 0 ? (
          <div className="p-10 text-center">
            <h2 className="font-display text-lg font-bold text-[#0B0F17] mb-1">
              No matching appointments
            </h2>
            <p className="text-sm text-[#4E5D73]">
              Adjust your doctor, date, or status filters to view other bookings.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE5F0] bg-[#F4F7FB] text-[11px] font-bold uppercase tracking-wider text-[#4E5D73]">
                  <th className="py-3.5 px-4">Patient</th>
                  <th className="py-3.5 px-4">Doctor</th>
                  <th className="py-3.5 px-4">Specialty</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Time</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE5F0] text-sm">
                {appointments.map((appt) => (
                  <tr key={appt.id} className="hover:bg-[#F4F7FB]/75 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0B0F17] whitespace-nowrap">
                        {appt.patientName}
                      </div>
                      <div className="text-xs text-[#4E5D73]">{appt.patientEmail}</div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#0B0F17] whitespace-nowrap">
                      {appt.doctorName}
                    </td>
                    <td className="py-3.5 px-4 text-[#4E5D73] whitespace-nowrap">
                      {appt.doctorSpecialty}
                    </td>
                    <td className="py-3.5 px-4 text-[#0B0F17] tabular-nums whitespace-nowrap">
                      {appt.fullDate}
                    </td>
                    <td className="py-3.5 px-4 text-[#0B0F17] tabular-nums whitespace-nowrap">
                      {formatTime12h(appt.timeLabel)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge
                        label={getAppointmentStatusLabel(appt.status)}
                        tone={getAppointmentStatusTone(appt.status)}
                      />
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-medium text-[#0F7AE5] whitespace-nowrap">
                      {appt.referenceCode}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
};
