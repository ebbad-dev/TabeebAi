import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '../types/auth';
import { mockAuth } from '../services/authMock';

// Set VITE_USE_MOCK=false in .env when Ebbad's backend is ready
const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('tabib_token');
    if (!token) {
      setIsLoading(false);
      return;
    }
    const restoreSession = USE_MOCK
      ? mockAuth.me(token)
      : import('../services/api').then((m) => m.api.me());

    restoreSession
      .then(setUser)
      .catch(() => localStorage.removeItem('tabib_token'))
      .finally(() => setIsLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = USE_MOCK
      ? await mockAuth.login(email, password)
      : await (await import('../services/api')).api.login(email, password);
    localStorage.setItem('tabib_token', res.access_token);
    setUser(res.user);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('tabib_token');
    setUser(null);
    if (!USE_MOCK) {
      import('../services/api')
        .then((m) => m.api.logout())
        .catch(() => {});
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
