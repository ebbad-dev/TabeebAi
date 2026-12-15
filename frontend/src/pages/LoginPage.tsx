import { type FormEvent, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { FormField } from '../components/FormField';
import { useAuth } from '../hooks/useAuth';

const DEMO_ACCOUNTS = [
  { label: 'Patient Portal', name: 'Bilal Hassan', email: 'bilal@shifacare.example' },
  { label: 'Reception Desk', name: 'Clinic Admin', email: 'reception@shifacare.example' },
];

function validate(email: string, password: string) {
  const errors: { email?: string; password?: string } = {};
  if (!email) errors.email = 'Email is required';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    errors.email = 'Enter a valid email address';
  if (!password) errors.password = 'Password is required';
  return errors;
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setServerError('');
    const errors = validate(email.trim(), password);
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setIsLoading(true);
    try {
      await login(email.trim(), password);
      // After login, user state is set in AuthContext. Navigate to / and let
      // RootRedirect handle role-based routing (PATIENT→/app, RECEPTION→/reception).
      navigate(from ?? '/', { replace: true });
    } catch (err: unknown) {
      const e = err as { status?: number; detail?: string };
      if (e.status === 401) {
        setServerError('Invalid email or password. Please check your credentials.');
      } else {
        setServerError('Something went wrong. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword('Demo123!');
    setFieldErrors({});
    setServerError('');
  }

  return (
    <AuthLayout>
      <div className="w-full max-w-md flex flex-col gap-6">
        <Card className="p-8">
          <header className="mb-6">
            <h2 className="font-headline text-headline-md text-on-surface mb-1">Welcome back</h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Sign in to your patient or reception account.
            </p>
          </header>

          {serverError && (
            <div
              className="mb-5 rounded-md bg-error-container px-4 py-3 font-body text-body-sm text-on-error-container"
              role="alert"
            >
              {serverError}
            </div>
          )}

          <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
            <FormField label="Email address" htmlFor="login-email" error={fieldErrors.email}>
              <Input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@shifacare.example"
                inputMode="email"
                autoComplete="email"
                error={!!fieldErrors.email}
                disabled={isLoading}
              />
            </FormField>

            <FormField label="Password" htmlFor="login-password" error={fieldErrors.password}>
              <div className="relative flex items-center">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="pr-11"
                  error={!!fieldErrors.password}
                  disabled={isLoading}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 inline-flex h-8 w-8 items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-subtle hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  {showPassword ? (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </FormField>

            <Button type="submit" isLoading={isLoading} className="mt-1">
              {!isLoading && (
                <>
                  <span>Sign in</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </>
              )}
            </Button>
          </form>
        </Card>

        {/* Demo access panel */}
        <div className="rounded-lg border border-border bg-surface p-5">
          <div className="flex items-center gap-2 mb-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-primary"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <h3 className="font-label text-label-lg text-on-surface">Demo access</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => fillDemo(acc.email)}
                className="flex min-w-0 flex-col items-start rounded-md border border-border bg-surface-subtle p-3 text-left transition-colors duration-[120ms] hover:border-primary hover:bg-primary-container/30"
              >
                <span className="font-label text-label-md text-primary">{acc.label}</span>
                <span className="font-body text-body-sm text-on-surface">{acc.name}</span>
                <span className="font-mono text-mono-sm text-on-surface-variant break-all">
                  {acc.email}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </AuthLayout>
  );
}
