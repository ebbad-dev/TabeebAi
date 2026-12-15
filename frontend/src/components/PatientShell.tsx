import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

// SVG icon for the Tabib AI logo mark
function TabibIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M12 3C7.02944 3 3 6.79812 3 11.4833C3 13.972 4.13694 16.2088 5.95222 17.758L5.2 21L8.68556 19.3492C9.72111 19.7448 10.8389 19.9667 12 19.9667C16.9706 19.9667 21 16.1685 21 11.4833C21 6.79812 16.9706 3 12 3Z"
        stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"
      />
      <path d="M12 8V15M8.5 11.5H15.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function initials(name: string) {
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  badge?: ReactNode;
}

function NavItems({ items, onLogout }: { items: NavItem[]; onLogout: () => void }) {
  return (
    <>
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/app'}
          className={({ isActive }) =>
            `flex items-center justify-between rounded-md px-3 py-2.5 transition-colors duration-[120ms] ${
              isActive
                ? 'bg-primary-container text-on-primary-container font-medium'
                : 'text-on-surface-variant hover:bg-surface-subtle hover:text-on-surface'
            }`
          }
        >
          <span className="flex items-center gap-3">
            <span className="text-[20px] leading-none">{item.icon}</span>
            <span className="font-label text-label-lg">{item.label}</span>
          </span>
          {item.badge}
        </NavLink>
      ))}

      <button
        onClick={onLogout}
        className="mt-2 flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-on-surface-variant transition-colors duration-[120ms] hover:bg-error-container hover:text-on-error-container"
      >
        <span className="text-[20px] leading-none">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </span>
        <span className="font-label text-label-lg">Logout</span>
      </button>
    </>
  );
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/app',
    label: 'Overview',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
      </svg>
    ),
  },
  {
    to: '/app/assistant',
    label: 'AI Assistant',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2a10 10 0 0 1 10 10c0 5.52-4.48 10-10 10a10 10 0 0 1-10-10A10 10 0 0 1 12 2z" /><path d="M12 8v4l3 3" />
      </svg>
    ),
    badge: <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />,
  },
  {
    to: '/app/appointments',
    label: 'My Appointments',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
];

interface PatientShellProps {
  children: ReactNode;
  clinicDate: string;
}

export function PatientShell({ children, clinicDate }: PatientShellProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  const userInitials = user ? initials(user.name) : '?';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background">
      {/* ── Desktop Sidebar ── */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between min-h-screen border-r border-border bg-surface px-4 py-6">
        <div className="flex flex-col gap-8">
          {/* Brand */}
          <div className="flex items-center gap-3 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-on-primary shadow-sm" aria-hidden="true">
              <TabibIcon size={20} />
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-on-surface tracking-tight">TABIB AI</span>
              <span className="font-label text-label-md text-on-surface-variant">Patient Portal</span>
            </div>
          </div>

          {/* Navigation */}
          <nav aria-label="Patient navigation" className="flex flex-col gap-1">
            <NavItems items={NAV_ITEMS} onLogout={handleLogout} />
          </nav>
        </div>

        {/* Bottom divider logout is included inside NavItems */}
      </aside>

      {/* ── Main Content ── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile top header */}
        <header className="flex lg:hidden items-center justify-between border-b border-border bg-surface px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-on-primary" aria-hidden="true">
              <TabibIcon size={18} />
            </div>
            <span className="font-headline text-title-md text-on-surface">TABIB AI</span>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-container text-on-primary-container font-label text-label-md">
            {userInitials}
          </div>
        </header>

        {/* Desktop top bar */}
        <header className="hidden lg:flex items-center justify-between border-b border-border bg-surface px-8 py-4">
          <div className="flex items-center gap-2 text-on-surface-variant">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span className="font-label text-label-lg tabular-nums">{clinicDate}</span>
            <span className="text-border" aria-hidden="true">·</span>
            <span className="font-body text-body-sm">ShifaCare Clinic Open</span>
          </div>

          <div className="flex items-center gap-3 rounded-full border border-border bg-surface-subtle py-1.5 pl-2 pr-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-on-primary font-label text-label-md">
              {userInitials}
            </div>
            <div className="flex flex-col">
              <span className="font-label text-label-lg text-on-surface leading-tight">{user?.name}</span>
              <span className="font-label text-label-md text-on-surface-variant leading-tight">Patient</span>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-6 sm:px-8 sm:py-8 pb-24 lg:pb-12 flex flex-col gap-8">
          {children}
        </main>
      </div>

      {/* ── Mobile Bottom Nav ── */}
      <nav aria-label="Mobile navigation" className="lg:hidden fixed bottom-0 inset-x-0 z-20 border-t border-border bg-surface px-2 py-2 grid grid-cols-3 gap-1">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/app'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-1 ${isActive ? 'text-primary' : 'text-on-surface-variant'}`
            }
          >
            <span className="text-[20px] leading-none">{item.icon}</span>
            <span className="font-label text-label-md">
              {item.label === 'My Appointments' ? 'Visits' : item.label === 'AI Assistant' ? 'AI Chat' : item.label}
            </span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
