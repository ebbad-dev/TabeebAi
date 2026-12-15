import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  Clock,
  Menu,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { motion, useScroll, useTransform } from 'motion/react';
import { CLINIC_DOCTORS, formatTime12h } from '../shared/clinic';
import type { UserDTO } from '../shared/types';
import { type AnatomyFocusKey, getDoctorVisualByNameOrSlug } from '../lib/doctorAssets';
import { BrandMark } from '../components/BrandMark';
import { ClinicAnatomy3D } from '../components/ClinicAnatomy3D';
import { DoctorAvatar } from '../components/DoctorAvatar';
import type { AppRoute } from '../components/AppShell';

interface LandingPageProps {
  user: UserDTO | null;
  onNavigate: (route: AppRoute) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ user, onNavigate }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroFocus, setHeroFocus] = useState<AnatomyFocusKey>('nadia-rehman');
  const heroContainerRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: heroContainerRef,
    offset: ['start start', 'end start'],
  });

  const heroCopyY = useTransform(scrollYProgress, [0, 1], [0, 48]);
  const heroStageY = useTransform(scrollYProgress, [0, 1], [0, -36]);
  const stripY = useTransform(scrollYProgress, [0, 1], [0, -18]);

  const goPrimary = () => {
    if (user) {
      onNavigate(user.role === 'RECEPTION' ? '/reception' : '/app/assistant');
    } else {
      onNavigate('/login');
    }
  };

  const goPortal = () => {
    if (user) {
      onNavigate(user.role === 'RECEPTION' ? '/reception' : '/app');
    } else {
      onNavigate('/login');
    }
  };

  return (
    <div className="min-h-screen bg-[#EEF3F9] text-[#0B0F17] overflow-x-clip">
      {/* Studio Spatial Hero with Floating Navigation & Parallax */}
      <section
        ref={heroContainerRef}
        className="relative min-h-[100svh] flex flex-col justify-between bg-gradient-to-b from-[#EEF3F9] via-[#E8F1FC] to-[#EEF3F9] pb-10"
      >
        {/* Subtle radial sky-blue aura */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-[8%] h-[420px] w-[420px] rounded-full bg-[#2FA5FF]/15 blur-3xl"
        />

        {/* Floating Pill Navigation */}
        <header className="relative z-20 mx-auto w-full max-w-[1320px] px-4 pt-5 sm:px-8">
          <div className="rounded-full border border-[#DCE5F0] bg-white/95 px-4 py-2.5 sm:px-6 flex items-center justify-between gap-6 shadow-sm">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
            >
              <BrandMark variant="primary" size="sm" />
              <span className="font-display text-base font-bold tracking-tight text-[#0B0F17]">
                Tabib AI
              </span>
            </a>

            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-1 rounded-full bg-[#F4F7FB] p-1 border border-[#DCE5F0]"
            >
              <a
                href="#hero"
                className="rounded-full bg-[#0B0F17] px-4 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
              >
                Home
              </a>
              <a
                href="#how-it-works"
                className="rounded-full px-4 py-1.5 text-xs font-semibold text-[#4E5D73] hover:text-[#0B0F17] transition-colors whitespace-nowrap shrink-0"
              >
                How it Works
              </a>
              <a
                href="#our-doctors"
                className="rounded-full px-4 py-1.5 text-xs font-semibold text-[#4E5D73] hover:text-[#0B0F17] transition-colors whitespace-nowrap shrink-0"
              >
                Our Doctors
              </a>
              <button
                type="button"
                onClick={goPrimary}
                className="rounded-full px-4 py-1.5 text-xs font-semibold text-[#4E5D73] hover:text-[#0B0F17] transition-colors whitespace-nowrap shrink-0"
              >
                AI Assistant
              </button>
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={goPortal}
                className="hidden md:inline-flex items-center gap-2 rounded-full bg-[#0B0F17] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{user ? 'Open Portal' : 'Sign in'}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#2FA5FF]" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F7FB] text-[#0B0F17] hover:bg-[#E0F2FE] transition-colors"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="md:hidden mt-3 rounded-3xl border border-[#DCE5F0] bg-white p-5 shadow-lg flex flex-col gap-2.5">
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-semibold text-[#0B0F17] hover:bg-[#F4F7FB]"
              >
                How it Works
              </a>
              <a
                href="#our-doctors"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-semibold text-[#0B0F17] hover:bg-[#F4F7FB]"
              >
                Our Doctors
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  goPrimary();
                }}
                className="text-left rounded-xl px-3 py-2 text-sm font-semibold text-[#0B0F17] hover:bg-[#F4F7FB]"
              >
                AI Assistant
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  goPortal();
                }}
                className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#0B0F17] px-4 py-2.5 text-sm font-semibold text-white"
              >
                <span>{user ? 'Open Portal' : 'Book an Appointment'}</span>
                <ArrowRight className="h-4 w-4 text-[#2FA5FF]" aria-hidden="true" />
              </button>
            </div>
          )}
        </header>

        {/* Hero Split Grid: Typography & CTAs on Left + Interactive 3D Clinical Model on Right */}
        <div
          id="hero"
          className="relative z-10 mx-auto w-full max-w-[1320px] px-4 py-8 sm:px-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center"
        >
          <motion.div
            style={{ y: heroCopyY }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 flex flex-col items-start"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#DCE5F0] bg-white px-4 py-1.5 text-xs font-semibold text-[#073B6B] shadow-xs mb-6">
              <Sparkles className="h-3.5 w-3.5 text-[#2FA5FF]" aria-hidden="true" />
              <span>ShifaCare Family Clinic · Islamabad</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl xl:text-[62px] font-extrabold tracking-tight text-[#0B0F17] text-balance leading-[1.04] mb-5">
              Healthcare,{' '}
              <span className="text-[#2FA5FF]">Reimagined</span>{' '}
              with AI.
            </h1>

            <p className="text-base sm:text-lg text-[#4E5D73] max-w-xl leading-relaxed mb-8">
              Meet Tabib AI — your intelligent clinic scheduling assistant. Book visits, reschedule appointments, and explore ShifaCare specialists through natural conversation backed by live clinic hours.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 mb-8">
              <button
                type="button"
                onClick={goPrimary}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#2FA5FF] px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#2FA5FF]/25 hover:bg-[#0F7AE5] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2FA5FF]"
              >
                <span>Book an Appointment</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={goPortal}
                className="inline-flex items-center gap-2.5 rounded-full border border-[#DCE5F0] bg-white px-6 py-3.5 text-sm font-semibold text-[#0B0F17] shadow-xs hover:border-[#2FA5FF] hover:bg-[#F4F7FB] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0F17]"
              >
                <MessageSquareText className="h-4 w-4 text-[#2FA5FF]" aria-hidden="true" />
                <span>Meet Your AI Assistant</span>
              </button>
            </div>

            {/* Compact Clinic Hours Preview */}
            <div className="w-full max-w-xl grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
              {CLINIC_DOCTORS.map((doc) => {
                const visual = getDoctorVisualByNameOrSlug(doc.slug);
                const selected = heroFocus === visual.focusKey;
                return (
                  <button
                    key={doc.slug}
                    type="button"
                    onClick={() => setHeroFocus(visual.focusKey)}
                    className={`rounded-2xl border p-3 text-left transition-all ${
                      selected
                        ? 'border-[#2FA5FF] bg-white shadow-sm -translate-y-0.5'
                        : 'border-[#DCE5F0] bg-white/75 hover:bg-white'
                    }`}
                  >
                    <p className="font-display text-xs font-bold text-[#0B0F17] truncate">
                      {doc.name}
                    </p>
                    <p className="text-[11px] font-medium text-[#2FA5FF] truncate">
                      {doc.specialty}
                    </p>
                    <p className="text-[11px] text-[#4E5D73] tabular-nums mt-1">
                      {formatTime12h(doc.startHour)} – {formatTime12h(doc.endHour)}
                    </p>
                  </button>
                );
              })}
            </div>
          </motion.div>

          {/* Right Column: Interactive Translucent 3D Clinical Figure */}
          <motion.div
            style={{ y: heroStageY }}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <ClinicAnatomy3D
              activeFocus={heroFocus}
              onSelectFocus={setHeroFocus}
              heightClassName="h-[380px] sm:h-[460px] lg:h-[500px]"
            />
          </motion.div>
        </div>

        {/* Hero Bottom Parallax Clinic Rules Strip */}
        <motion.div
          style={{ y: stripY }}
          className="relative z-10 mx-auto w-full max-w-[1320px] px-4 sm:px-8"
        >
          <div className="care-card rounded-2xl px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs sm:text-sm text-[#0B0F17]">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0F7AE5]">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-medium">Monday – Friday clinic hours · 30-minute slots</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#16A34A]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-medium">Explicit patient confirmation before any change</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0F7AE5]">
                <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-medium">Real-time sync with ShifaCare Reception</span>
            </div>
          </div>
        </motion.div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="mx-auto max-w-[1320px] px-4 py-16 sm:px-8 sm:py-24">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.45 }}
          className="max-w-2xl mb-10"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-[#2FA5FF] mb-2">
            Scheduling Architecture
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B0F17] tracking-tight mb-3">
            Intelligent scheduling built on real clinic rules
          </h2>
          <p className="text-base text-[#4E5D73]">
            Every conversation connects directly to ShifaCare&apos;s PostgreSQL appointment schedule so availability is authoritative and double bookings are structurally impossible.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '01. Conversational Intake',
              title: 'Ask in plain English or Roman Urdu',
              body: 'Request a new booking, reschedule an existing visit, or ask which doctor is free without navigating complex forms.',
            },
            {
              step: '02. Authoritative Validation',
              title: 'Verified against live doctor hours',
              body: 'The scheduling engine checks doctor working days, 30-minute slot boundaries, and active bookings before proposing any slot.',
            },
            {
              step: '03. Patient Confirmation',
              title: 'Updated only after you approve',
              body: 'Review current and proposed appointment details side by side. Reception sees confirmed changes immediately.',
            },
          ].map((card, index) => (
            <motion.article
              key={card.step}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, delay: index * 0.08 }}
              whileHover={{ y: -4 }}
              className="care-card rounded-[24px] p-7 flex flex-col justify-between transition-shadow hover:shadow-lg"
            >
              <div>
                <span className="inline-block font-mono text-xs font-semibold text-[#2FA5FF] mb-3">
                  {card.step}
                </span>
                <h3 className="font-display text-xl font-bold text-[#0B0F17] mb-2.5">
                  {card.title}
                </h3>
                <p className="text-sm text-[#4E5D73] leading-relaxed">{card.body}</p>
              </div>
              <div className="mt-6 h-1 w-12 rounded-full bg-[#2FA5FF]/35" aria-hidden="true" />
            </motion.article>
          ))}
        </div>
      </section>

      {/* Our Doctors Section with Generated Clinical Portraits */}
      <section id="our-doctors" className="py-16 sm:py-20 bg-white border-y border-[#DCE5F0]">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#2FA5FF] mb-2">
                Clinical Roster
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B0F17] tracking-tight mb-2">
                ShifaCare Family Clinic Doctors
              </h2>
              <p className="text-base text-[#4E5D73]">
                Consultations run Monday through Friday in dedicated 30-minute scheduled slots.
              </p>
            </div>
            <button
              type="button"
              onClick={goPrimary}
              className="inline-flex w-fit items-center gap-2 rounded-full bg-[#0B0F17] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E293B] transition-colors whitespace-nowrap"
            >
              <span>Check Availability</span>
              <ArrowRight className="h-4 w-4 text-[#2FA5FF]" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CLINIC_DOCTORS.map((doc, idx) => {
              const visual = getDoctorVisualByNameOrSlug(doc.slug);
              return (
                <motion.article
                  key={doc.slug}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.45, delay: idx * 0.08 }}
                  whileHover={{ y: -4 }}
                  className="rounded-[24px] border border-[#DCE5F0] bg-[#F4F7FB] p-6 flex flex-col justify-between gap-5 transition-shadow hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 mb-5">
                      <DoctorAvatar
                        doctorNameOrSlug={doc.slug}
                        alt={doc.name}
                        size="xl"
                      />
                      <span className="rounded-full bg-[#E0F2FE] px-3 py-1 text-[11px] font-semibold text-[#073B6B] whitespace-nowrap">
                        30-min slots
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#0B0F17]">
                      {doc.name}
                    </h3>
                    <p className="text-sm font-semibold text-[#2FA5FF] mt-0.5">
                      {doc.specialty}
                    </p>
                    <p className="text-xs text-[#4E5D73] mt-2 leading-relaxed">
                      {visual.clinicalScope}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#DCE5F0] flex items-center justify-between gap-3">
                    <div className="text-xs text-[#4E5D73] space-y-0.5 tabular-nums">
                      <p>
                        <span className="font-semibold text-[#0B0F17]">Days:</span>{' '}
                        {doc.workingDaysLabel}
                      </p>
                      <p>
                        <span className="font-semibold text-[#0B0F17]">Hours:</span>{' '}
                        {formatTime12h(doc.startHour)} – {formatTime12h(doc.endHour)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={goPrimary}
                      className="rounded-full bg-white border border-[#DCE5F0] px-3.5 py-2 text-xs font-semibold text-[#0B0F17] hover:border-[#2FA5FF] hover:text-[#0F7AE5] transition-colors whitespace-nowrap"
                    >
                      Book visit
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bold High-Contrast Obsidian & Sky-Blue Closing Callout */}
      <section className="bg-[#0B0F17] text-white py-16 sm:py-20">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-widest text-[#2FA5FF] mb-3">
              ShifaCare Family Clinic · Islamabad
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight text-balance">
              Book smarter. Confirm safely.{' '}
              <span className="text-[#2FA5FF]">Sync live.</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={goPrimary}
              className="inline-flex items-center gap-2 rounded-full bg-[#2FA5FF] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#0F7AE5] transition-colors whitespace-nowrap"
            >
              <span>{user ? 'Open AI Assistant' : 'Sign in to Book'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#DCE5F0] bg-[#EEF3F9] py-7">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#4E5D73]">
          <div className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <span className="font-display font-bold text-[#0B0F17]">Tabib AI</span>
            <span aria-hidden="true">·</span>
            <span>Healthcare appointments, intelligently managed.</span>
          </div>
          <p className="text-xs text-[#4E5D73]">
            ShifaCare Family Clinic, Islamabad · Medical emergency? Call 1122 immediately.
          </p>
        </div>
      </footer>
    </div>
  );
};
