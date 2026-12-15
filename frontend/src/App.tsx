import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { LoginPage } from './pages/LoginPage';
import { PatientApp } from './pages/PatientApp';
import { ReceptionApp } from './pages/ReceptionApp';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoadingIndicator } from './components/LoadingIndicator';

function RootRedirect() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isLoading) return;
    if (!user) navigate('/login', { replace: true });
    else if (user.role === 'RECEPTION') navigate('/reception', { replace: true });
    else navigate('/app', { replace: true });
  }, [user, isLoading, navigate]);

  return <LoadingIndicator />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/app/*"
        element={
          <ProtectedRoute allowedRole="PATIENT">
            <PatientApp />
          </ProtectedRoute>
        }
      />
      <Route
        path="/reception/*"
        element={
          <ProtectedRoute allowedRole="RECEPTION">
            <ReceptionApp />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
