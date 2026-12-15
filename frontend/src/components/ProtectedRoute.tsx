import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { LoadingIndicator } from './LoadingIndicator';
import type { UserRole } from '../types/auth';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRole?: UserRole;
}

export function ProtectedRoute({ children, allowedRole }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <LoadingIndicator />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (allowedRole && user.role !== allowedRole) {
    return <Navigate to={user.role === 'RECEPTION' ? '/reception' : '/app'} replace />;
  }

  return <>{children}</>;
}
