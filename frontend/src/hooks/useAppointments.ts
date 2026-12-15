import { useEffect, useState } from 'react';
import type { Appointment } from '../types/appointment';
import { api } from '../services/api';

type Status = 'loading' | 'success' | 'error' | 'unavailable';

interface AppointmentsState {
  status: Status;
  data: Appointment[];
  error: string | null;
}

export function useAppointments() {
  const [state, setState] = useState<AppointmentsState>({
    status: 'loading',
    data: [],
    error: null,
  });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading', data: [], error: null });

    // Backend (Ebbad's) is not yet available. This call will fail until
    // GET /api/appointments/me is implemented and running.
    api.appointments
      .me()
      .then((data) => {
        if (!cancelled) setState({ status: 'success', data, error: null });
      })
      .catch((err: { status?: number; detail?: string }) => {
        if (cancelled) return;
        if (err.status === 401) {
          setState({ status: 'error', data: [], error: 'Session expired. Please sign in again.' });
        } else if (err.status === undefined || err.status === 0 || err.status >= 500) {
          setState({ status: 'unavailable', data: [], error: null });
        } else {
          setState({ status: 'error', data: [], error: err.detail ?? 'Failed to load appointments.' });
        }
      });

    return () => { cancelled = true; };
  }, []);

  const upcoming = state.data.filter((a) => a.status === 'BOOKED');

  return { ...state, upcoming };
}
