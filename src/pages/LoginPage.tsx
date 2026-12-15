import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Eye,
  EyeOff,
  MessageSquare,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { api, ApiError } from '../lib/api';
import type { UserDTO } from '../shared/types';
import { BrandMark } from '../components/BrandMark';
import type { AppRoute } from '../components/AppShell';

const BRAIN_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260715_082433_69699cf8-444b-4484-93cc-053e57896dfd.mp4';

interface LoginPageProps {
  onSuccess: (user: UserDTO) => void;
  onNavigate: (route: AppRoute) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onSuccess, onNavigate }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const user = await api.login(trimmedEmail, password);
      onSuccess(user);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#EEF3F9] text-[#0B0F17]">
      {/* Left Cinematic Brain Video Visual Column */}
      <section className="relative lg:col-span-7 flex flex-col justify-between overflow-hidden bg-[#061121] text-white px-6 py-8 sm:px-12 lg:px-16 lg:py-12">
        {/* Background Brain Visualization Video + Measured Dark Scrim */}
        {!videoFailed && (
          <video
            src={BRAIN_VIDEO_URL}
            autoPlay
            loop
            muted
            playsInline
            onError={() => setVideoFailed(true)}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#061121]/88 via-[#071A33]/72 to-[#0B0F17]/92"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -right-24 h-80 w-80 rounded-full bg-[#2FA5FF]/20 blur-3xl"
        />

        <header className="relative z-10 flex items-center justify-between gap-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-[#2FA5FF] rounded-xl"
          >
            <BrandMark size="lg" />
            <div className="flex flex-col">
              <span className="font-display text-base font-bold tracking-tight text-white">
                Tabib AI
              </span>
              <span className="text-xs font-medium text-[#93C5FD]">
                ShifaCare Family Clinic
              </span>
            </div>
          </a>

          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="rounded-full border border-white/20 bg-white/10 backdrop-blur-md px-4 py-1.5 text-xs font-semibold text-white hover:border-[#2FA5FF] hover:bg-white/15 transition-colors whitespace-nowrap"
          >
            Back to home
          </a>
        </header>

        <motion.main
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="relative z-10 my-10 lg:my-0 max-w-xl"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-[#38BDF8] mb-3">
            Intelligent Healthcare Platform
          </p>

          <h1 className="font-display text-3xl sm:text-4xl xl:text-[42px] font-extrabold text-white tracking-tight text-balance leading-[1.08] mb-4">
            Your health schedule, simplified.
          </h1>

          <p className="text-base text-white/80 mb-8 leading-relaxed">
            Sign in to access ShifaCare Family Clinic appointments, conversational AI scheduling, your verified QR patient pass, and live reception coordination.
          </p>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-8">
            <li className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md p-4">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2FA5FF]/25 text-[#38BDF8]">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-white">Natural-language booking</p>
                <p className="text-xs text-white/75 mt-0.5">
                  English and Roman Urdu scheduling with real clinic hours.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md p-4">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#16A34A]/25 text-[#4ADE80]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-white">Explicit confirmation</p>
                <p className="text-xs text-white/75 mt-0.5">
                  Visits update only after patient approval.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md p-4">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2FA5FF]/25 text-[#38BDF8]">
                <QrCode className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-white">Digital QR Identity</p>
                <p className="text-xs text-white/75 mt-0.5">
                  Short-lived scannable clinic pass for check-in.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md p-4">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2FA5FF]/25 text-[#38BDF8]">
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-white">Live reception sync</p>
                <p className="text-xs text-white/75 mt-0.5">
                  Real-time coordination across all clinic desks.
                </p>
              </div>
            </li>
          </ul>

          <div className="hidden sm:flex items-center justify-between rounded-2xl border border-white/15 bg-[#0B0F17]/75 backdrop-blur-md px-6 py-4">
            <div className="flex items-center gap-3">
              <svg
                width="44"
                height="24"
                viewBox="0 0 44 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="text-[#2FA5FF]"
                aria-hidden="true"
              >
                <path
                  d="M2 12H10L14 4L20 20L25 9L29 12H42"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <p className="text-xs text-white/85">
                Healthcare appointments, intelligently managed.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#38BDF8]">ShifaCare Islamabad</span>
          </div>
        </motion.main>

        <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-6 border-t border-white/15 text-xs text-white/70">
          <span>ShifaCare Family Clinic · Monday–Friday</span>
          <span>Emergency? Call 1122</span>
        </footer>
      </section>

      {/* Right Clean Sign-In Column (Zero exposed credentials or passwords) */}
      <section className="lg:col-span-5 flex items-center justify-center px-6 py-10 sm:px-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-md flex flex-col gap-5"
        >
          <article className="care-card rounded-[24px] p-8">
            <header className="mb-6">
              <p className="text-xs font-bold uppercase tracking-wider text-[#2FA5FF] mb-1.5">
                Secure Portal Access
              </p>
              <h2 className="font-display text-2xl font-bold text-[#0B0F17] mb-1">
                Sign in to Tabib AI
              </h2>
              <p className="text-sm text-[#4E5D73]">
                Enter your registered clinic email and password to continue.
              </p>
            </header>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-2xl border border-[#DC2626]/30 bg-[#FFEDEA] px-4 py-3 text-sm text-[#7F1D1D]"
              >
                {error}
              </div>
            )}

            <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-email" className="text-sm font-semibold text-[#0B0F17]">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@clinic.example"
                  inputMode="email"
                  autoComplete="email"
                  className="w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB] px-3.5 py-2.5 text-sm text-[#0B0F17] placeholder:text-[#7B889C] focus:border-[#2FA5FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2FA5FF]/20"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-password" className="text-sm font-semibold text-[#0B0F17]">
                  Password
                </label>
                <div className="relative flex items-center">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-[#DCE5F0] bg-[#F4F7FB] pl-3.5 pr-11 py-2.5 text-sm text-[#0B0F17] placeholder:text-[#7B889C] focus:border-[#2FA5FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2FA5FF]/20"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#4E5D73] hover:bg-white hover:text-[#0B0F17] focus-visible:outline-2 focus-visible:outline-[#2FA5FF]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0B0F17] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-[#1E293B] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0F17]"
              >
                <span>{loading ? 'Signing in...' : 'Sign in'}</span>
                <ArrowRight className="h-4 w-4 text-[#2FA5FF]" aria-hidden="true" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#DCE5F0] text-xs text-[#4E5D73] leading-relaxed">
              Need clinic access or password assistance? Contact ShifaCare Reception Desk in person or via your clinic administrator.
            </div>
          </article>
        </motion.div>
      </section>
    </div>
  );
};
