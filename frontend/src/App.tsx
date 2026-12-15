import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./components/AuthProvider";
import { RequireRole } from "./components/RequireRole";
import { LoginPage } from "./pages/LoginPage";
import { PatientPlaceholder } from "./pages/PatientPlaceholder";
import { ReceptionDashboard } from "./features/reception/ReceptionDashboard";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/app/*"
            element={
              <RequireRole role="PATIENT">
                <PatientPlaceholder />
              </RequireRole>
            }
          />
          <Route
            path="/reception/*"
            element={
              <RequireRole role="RECEPTION">
                <ReceptionDashboard />
              </RequireRole>
            }
          />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
