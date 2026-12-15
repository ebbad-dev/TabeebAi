import React from 'react';
import {
  Bot,
  Calendar,
  CalendarDays,
  History,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  Stethoscope,
  Table2,
} from 'lucide-react';
import type { ClinicMetaDTO, UserDTO } from '../shared/types';
import { BrandMark } from './BrandMark';

export type AppRoute =
  | '/'
  | '/login'
  | '/app'
  | '/app/assistant'
  | '/app/appointments'
  | '/app/doctors'
  | '/reception'
  | '/reception/history';

interface AppShellProps {
  user: UserDTO;
  clinicMeta: ClinicMetaDTO | null;
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => void;
  onOpenReset?: () => void;
  children: React.ReactNode;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export const AppShell: React.FC<AppShellProps> = ({
  user,
  clinicMeta,
  currentRoute,
  onNavigate,
  onLogout,
  onOpenReset,
  children,
}) => {
  const isReception = user.role === 'RECEPTION';
  const clinicDate = clinicMeta?.clinicDateLabel ?? 'Tuesday, 15 December 2026';

  const patientLinks: {
    route: AppRoute;
    label: string;
    mobileLabel: string;
    icon: React.ReactNode;
  }[] = [
    {
      route: '/app',
      label: 'Overview',
      mobileLabel: 'Overview',
      icon: <LayoutDashboard className="h-[17px] w-[17px]" />,
    },
    {
      route: '/app/assistant',
      label: 'AI Assistant',
      mobileLabel: 'AI Chat',
      icon: <Bot className="h-[17px] w-[17px]" />,
    },
    {
      route: '/app/appointments',
      label: 'My Appointments',
      mobileLabel: 'Visits',
      icon: <CalendarDays className="h-[17px] w-[17px]" />,
    },
    {
      route: '/app/doctors',
      label: 'Doctors',
      mobileLabel: 'Doctors',
      icon: <Stethoscope className="h-[17px] w-[17px]" />,
    },
  ];

  const receptionLinks: {
    route: AppRoute;
    label: string;
    mobileLabel: string;
    icon: React.ReactNode;
  }[] = [
    {
      route: '/reception',
      label: 'All Appointments',
      mobileLabel: 'Schedule',
      icon: <Table2 className="h-[17px] w-[17px]" />,
    },
    {
      route: '/reception/history',
      label: 'Change History',
      mobileLabel: 'History',
      icon: <History className="h-[17px] w-[17px]" />,
    },
  ];

  const navItems = isReception ? receptionLinks : patientLinks;

  return (
    <div className="min-h-screen flex flex-col bg-[#EEF3F9] text-[#0B0F17]">
      {/* Desktop Carelink Floating Top Pill Navigation */}
      <header className="hidden lg:block sticky top-0 z-30 bg-[#EEF3F9] border-b border-[#DCE5F0]">
        <div className="mx-auto max-w-[1440px] px-6 xl:px-8 py-3.5 flex items-center justify-between gap-6">
          {/* Left: Brand Lockup */}
          <a
            href={isReception ? '/reception' : '/app'}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(isReception ? '/reception' : '/app');
            }}
            className="flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2FA5FF] shrink-0"
          >
            <BrandMark variant={isReception ? 'navy' : 'primary'} />
            <div className="flex flex-col">
              <span className="font-display text-base font-bold tracking-tight text-[#0B0F17] whitespace-nowrap leading-tight">
                Tabib AI
              </span>
              <span className="text-[11px] font-medium text-[#4E5D73] whitespace-nowrap leading-tight">
                {isReception ? 'ShifaCare Reception' : 'ShifaCare Clinic'}
              </span>
            </div>
          </a>

          {/* Center: Floating Pill Switcher */}
          <nav
            aria-label={isReception ? 'Reception navigation' : 'Patient navigation'}
            className="flex items-center gap-1 rounded-full border border-[#DCE5F0] bg-white p-1 shadow-xs"
          >
            {navItems.map((item) => {
              const active = currentRoute === item.route;
              return (
                <a
                  key={item.route}
                  href={item.route}
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.route);
                  }}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2FA5FF] ${
                    active
                      ? 'bg-[#0B0F17] text-white shadow-xs'
                      : 'text-[#4E5D73] hover:bg-[#F4F7FB] hover:text-[#0B0F17]'
                  }`}
                >
                  <span className={active ? 'text-[#2FA5FF]' : 'text-[#4E5D73]'} aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>

          {/* Right: Clinic Date + User Chip + Logout */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden xl:flex items-center gap-2 rounded-full border border-[#DCE5F0] bg-white px-3.5 py-2 text-xs font-medium text-[#0B0F17] tabular-nums shadow-xs whitespace-nowrap">
              <Calendar className="h-3.5 w-3.5 text-[#2FA5FF] shrink-0" aria-hidden="true" />
              <span>Clinic date: {clinicDate}</span>
            </div>

            <div className="flex items-center gap-2.5 rounded-full border border-[#DCE5F0] bg-white py-1 pl-1.5 pr-3.5 shadow-xs">
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white ${
                  isReception ? 'bg-[#0B0F17]' : 'bg-[#2FA5FF]'
                }`}
              >
                {getInitials(user.fullName)}
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-[#0B0F17] leading-tight whitespace-nowrap">
                  {user.fullName}
                </span>
                <span className="text-[11px] text-[#4E5D73] leading-tight whitespace-nowrap">
                  {isReception ? 'Reception Admin' : user.email}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#4E5D73] hover:border-[#DC2626]/40 hover:bg-[#FFEDEA] hover:text-[#7F1D1D] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2FA5FF]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Header */}
      <header className="flex lg:hidden items-center justify-between border-b border-[#DCE5F0] bg-white px-4 py-3 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandMark variant={isReception ? 'navy' : 'primary'} size="sm" />
          <div className="flex flex-col min-w-0">
            <span className="font-display text-sm font-bold text-[#0B0F17] whitespace-nowrap leading-tight">
              Tabib AI
            </span>
            <span className="text-[11px] text-[#4E5D73] truncate tabular-nums leading-tight">
              Clinic date: {clinicDate}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isReception && onOpenReset && (
            <button
              type="button"
              onClick={onOpenReset}
              className="inline-flex items-center gap-1 rounded-full border border-[#DC2626]/30 bg-[#FFEDEA] px-2.5 py-1.5 text-xs font-semibold text-[#7F1D1D] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            aria-label="Logout"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DCE5F0] bg-[#F4F7FB] text-[#4E5D73] hover:bg-[#FFEDEA] hover:text-[#7F1D1D]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">{children}</div>

      {/* Mobile Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className={`lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#DCE5F0] bg-white px-2 py-1.5 grid ${
          isReception ? 'grid-cols-2' : 'grid-cols-4'
        } gap-1`}
      >
        {navItems.map((item) => {
          const active = currentRoute === item.route;
          return (
            <a
              key={item.route}
              href={item.route}
              aria-current={active ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(item.route);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold rounded-xl transition-colors ${
                active
                  ? 'bg-[#0B0F17] text-white'
                  : 'text-[#4E5D73]'
              }`}
            >
              <span aria-hidden="true" className={active ? 'text-[#2FA5FF]' : ''}>
                {item.icon}
              </span>
              <span className="whitespace-nowrap">{item.mobileLabel}</span>
            </a>
          );
        })}
      </nav>
    </div>
  );
};
