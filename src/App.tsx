/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, type AppRoute } from './components/AppShell';
import { ConfirmDialog } from './components/ConfirmationCard';
import { api, ApiError } from './lib/api';
import { AssistantPage } from './pages/AssistantPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MyAppointmentsPage } from './pages/MyAppointmentsPage';
import { PatientDashboardPage } from './pages/PatientDashboardPage';
import { ReceptionDashboardPage } from './pages/ReceptionDashboardPage';
import { ReceptionHistoryPage } from './pages/ReceptionHistoryPage';
import type { ClinicMetaDTO, UserDTO } from './shared/types';

function normalizeRoute(pathname: string): AppRoute {
  if (pathname === '/' || pathname === '') return '/';
  if (pathname === '/login') return '/login';
  if (pathname === '/app') return '/app';
  if (pathname === '/app/assistant') return '/app/assistant';
  if (pathname === '/app/appointments') return '/app/appointments';
  if (pathname === '/app/doctors') return '/app/doctors';
  if (pathname === '/reception') return '/reception';
  if (pathname === '/reception/history') return '/reception/history';
  return '/';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname),
  );
  const [user, setUser] = useState<UserDTO | null>(null);
  const [clinicMeta, setClinicMeta] = useState<ClinicMetaDTO | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [presetPrompt, setPresetPrompt] = useState<string | null>(null);

  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);
  const [receptionRefreshTick, setReceptionRefreshTick] = useState(0);

  const navigate = useCallback((nextRoute: AppRoute, prompt?: string) => {
    if (prompt) {
      setPresetPrompt(prompt);
    }
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const [metaRes, meRes] = await Promise.all([
          api.getMeta().catch(() => null),
          api.me().catch(() => null),
        ]);
        if (cancelled) return;
        if (metaRes) setClinicMeta(metaRes);
        if (meRes?.user) setUser(meRes.user);
      } finally {
        if (!cancelled) setBootstrapping(false);
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  // Role & auth route synchronization
  useEffect(() => {
    if (bootstrapping) return;

    const isPatientRoute = route.startsWith('/app');
    const isReceptionRoute = route.startsWith('/reception');

    if ((isPatientRoute || isReceptionRoute) && !user) {
      navigate('/login');
      return;
    }

    if (user) {
      if (route === '/login') {
        navigate(user.role === 'RECEPTION' ? '/reception' : '/app');
        return;
      }
      if (user.role === 'RECEPTION' && isPatientRoute) {
        navigate('/reception');
        return;
      }
      if (user.role === 'PATIENT' && isReceptionRoute) {
        navigate('/app');
      }
    }
  }, [bootstrapping, route, user, navigate]);

  const handleLoginSuccess = (loggedInUser: UserDTO) => {
    setUser(loggedInUser);
    navigate(loggedInUser.role === 'RECEPTION' ? '/reception' : '/app');
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setPresetPrompt(null);
    navigate('/login');
  };

  const handleConfirmReset = async () => {
    if (resetBusy) return;
    setResetBusy(true);
    try {
      const res = await api.resetDemoData();
      setResetDialogOpen(false);
      setResetFeedback(res.message);
      setReceptionRefreshTick((t) => t + 1);
    } catch (err) {
      setResetDialogOpen(false);
      setResetFeedback(
        err instanceof ApiError ? err.message : 'Unable to reset demo data.',
      );
    } finally {
      setResetBusy(false);
    }
  };

  const isProtectedRoute = route.startsWith('/app') || route.startsWith('/reception');

  if (bootstrapping && isProtectedRoute) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#EEF3F9] text-[#0B0F17]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-full border-2 border-[#2FA5FF] border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-[#4E5D73]">Loading ShifaCare Clinic...</p>
        </div>
      </div>
    );
  }

  if (route === '/') {
    return <LandingPage user={user} onNavigate={(r) => navigate(r)} />;
  }

  if (route === '/login' || !user) {
    return (
      <LoginPage
        onSuccess={handleLoginSuccess}
        onNavigate={(r) => navigate(r)}
      />
    );
  }

  return (
    <>
      <AppShell
        user={user}
        clinicMeta={clinicMeta}
        currentRoute={route}
        onNavigate={(r) => navigate(r)}
        onLogout={handleLogout}
        onOpenReset={
          user.role === 'RECEPTION'
            ? () => {
                setResetFeedback(null);
                setResetDialogOpen(true);
              }
            : undefined
        }
      >
        {resetFeedback && user.role === 'RECEPTION' && (
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-8 pt-4">
            <div
              role="status"
              className="rounded-2xl border border-[#16A34A]/40 bg-[#DCFCE7] px-4 py-3 text-sm text-[#065F46] flex items-center justify-between gap-4"
            >
              <span>{resetFeedback}</span>
              <button
                type="button"
                onClick={() => setResetFeedback(null)}
                className="text-xs font-semibold underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {user.role === 'RECEPTION' ? (
          route === '/reception/history' ? (
            <ReceptionHistoryPage
              user={user}
              refreshTick={receptionRefreshTick}
              onNavigate={(r) => navigate(r)}
            />
          ) : (
            <ReceptionDashboardPage
              user={user}
              refreshTick={receptionRefreshTick}
              onOpenReset={() => {
                setResetFeedback(null);
                setResetDialogOpen(true);
              }}
              onNavigate={(r) => navigate(r)}
            />
          )
        ) : route === '/app/assistant' ? (
          <AssistantPage
            user={user}
            initialPrompt={presetPrompt}
            onClearInitialPrompt={() => setPresetPrompt(null)}
            onNavigate={(r) => navigate(r)}
          />
        ) : route === '/app/appointments' ? (
          <MyAppointmentsPage
            user={user}
            clinicMeta={clinicMeta}
            onNavigate={(r, prompt) => navigate(r, prompt)}
          />
        ) : route === '/app/doctors' ? (
          <DoctorsPage
            user={user}
            clinicMeta={clinicMeta}
            onNavigate={(r, prompt) => navigate(r, prompt)}
          />
        ) : (
          <PatientDashboardPage
            user={user}
            clinicMeta={clinicMeta}
            onNavigate={(r, prompt) => navigate(r, prompt)}
          />
        )}
      </AppShell>

      <ConfirmDialog
        open={resetDialogOpen}
        title="Reset demonstration data?"
        description="This will delete all appointments, conversation messages, pending confirmations, and audit logs, and restore the exact 3 initial seed appointments."
        confirmLabel="Confirm reset"
        busy={resetBusy}
        onCancel={() => setResetDialogOpen(false)}
        onConfirm={handleConfirmReset}
      />
    </>
  );
}
