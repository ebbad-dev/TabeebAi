// Placeholder for Laiba's patient dashboard / chat (frontend/src/features/patient, chat, appointments).
import { useAuth } from "../hooks/useAuth";

export function PatientPlaceholder() {
  const { user, logout } = useAuth();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <h1 className="font-display text-xl font-bold text-dark-navy">Welcome, {user?.name}</h1>
      <p className="text-sm text-muted-text">The patient dashboard and AI assistant are under construction.</p>
      <button onClick={logout} className="text-sm font-medium text-primary underline">
        Log out
      </button>
    </div>
  );
}
