import { useAuth } from '../hooks/useAuth';

export function PatientApp() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
      <h1 className="font-headline text-headline-md text-on-surface">Patient Dashboard</h1>
      <p className="font-body text-body-md text-on-surface-variant">Welcome, {user?.name}.</p>
      <p className="font-body text-body-sm text-on-surface-variant">
        Feature 2 — Patient dashboard coming next.
      </p>
      <button
        onClick={logout}
        className="font-label text-label-lg text-primary hover:underline"
      >
        Sign out
      </button>
    </div>
  );
}
