// Minimal functional placeholder so the app is testable end-to-end.
// Laiba owns the real /login screen per design.md section 8.1 (Stitch reference) — replace freely.
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { useAuth } from "../hooks/useAuth";
import { ApiRequestError } from "../services/apiClient";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await login(email, password);
      navigate(user.role === "RECEPTION" ? "/reception" : "/app");
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8">
        <h1 className="font-display text-xl font-bold text-dark-navy">Tabib AI</h1>
        <p className="mt-1 text-sm text-muted-text">ShifaCare Family Clinic</p>

        <label className="mt-6 block text-sm font-medium text-dark-navy">
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="mt-1 w-full rounded-[10px] border border-border px-3 py-2 text-sm"
          />
        </label>
        <label className="mt-4 block text-sm font-medium text-dark-navy">
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="mt-1 w-full rounded-[10px] border border-border px-3 py-2 text-sm"
          />
        </label>

        {error && <p className="mt-3 text-sm text-error">{error}</p>}

        <Button type="submit" disabled={busy} className="mt-6 w-full">
          {busy ? "Signing in…" : "Sign in"}
        </Button>

        <p className="mt-4 text-xs text-muted-text">
          Demo: reception@shifacare.example / bilal@shifacare.example — password Demo123!
        </p>
      </form>
    </div>
  );
}
