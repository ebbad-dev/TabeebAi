import type { ReactNode } from 'react';
import { BrandMark } from './BrandMark';

const BENEFITS = [
  {
    label: 'Natural-language booking',
    description: 'Schedule or reschedule visits in plain conversation.',
    icon: '💬',
    iconBg: 'bg-primary-container text-primary',
  },
  {
    label: 'Explicit confirmation',
    description: 'Appointments update only after your approval.',
    icon: '✓',
    iconBg: 'bg-secondary-container text-on-secondary-container',
  },
  {
    label: 'Voice-ready assistance',
    description: 'Speak directly to check doctor hours and slots.',
    icon: '🎙',
    iconBg: 'bg-primary-container text-primary',
  },
  {
    label: 'Live clinic sync',
    description: 'Connected directly to ShifaCare reception.',
    icon: '📅',
    iconBg: 'bg-primary-container text-primary',
  },
];

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12">
      {/* Left brand column */}
      <section className="lg:col-span-7 flex flex-col justify-between bg-surface border-b lg:border-b-0 lg:border-r border-border px-6 py-8 sm:px-12 lg:px-16 lg:py-12">
        <header>
          <BrandMark />
        </header>

        <main className="my-12 lg:my-0 max-w-xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary-container px-3.5 py-1.5 text-on-primary-container mb-6">
            <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
            <span className="font-label text-label-md">Your Intelligent Healthcare Receptionist</span>
          </div>

          <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-on-surface text-balance mb-4">
            Your health journey, made simpler.
          </h1>

          <p className="font-body text-body-lg text-on-surface-variant text-pretty mb-10">
            Book, manage and update your clinic appointments through an intelligent assistant.
          </p>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-10">
            {BENEFITS.map((b) => (
              <li
                key={b.label}
                className="flex items-start gap-3 rounded-md border border-border bg-surface-subtle p-4"
              >
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-lg ${b.iconBg}`}
                  aria-hidden="true"
                >
                  {b.icon}
                </span>
                <div>
                  <p className="font-label text-label-lg text-on-surface">{b.label}</p>
                  <p className="font-body text-body-sm text-on-surface-variant">{b.description}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden sm:flex items-center justify-between rounded-lg border border-border bg-surface-subtle px-6 py-4">
            <div className="flex items-center gap-3">
              <svg
                width="44"
                height="24"
                viewBox="0 0 44 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="text-primary"
                aria-hidden="true"
              >
                <path
                  d="M2 12H10L14 4L20 20L25 9L29 12H42"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <p className="font-body text-body-sm text-on-surface-variant">
                Healthcare appointments, intelligently managed.
              </p>
            </div>
            <span className="font-label text-label-md text-primary">ShifaCare Clinic</span>
          </div>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-2 pt-6 border-t border-border">
          <span className="font-body text-body-sm text-on-surface-variant">
            ShifaCare Outpatient Clinic · Monday–Friday
          </span>
          <span className="font-body text-body-sm text-on-surface-variant">Emergency? Call 1122</span>
        </footer>
      </section>

      {/* Right form column */}
      <section className="lg:col-span-5 flex items-center justify-center px-6 py-12 sm:px-10 bg-background">
        {children}
      </section>
    </div>
  );
}
