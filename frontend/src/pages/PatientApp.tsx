import { Routes, Route, Navigate } from 'react-router-dom';
import { PatientShell } from '../components/PatientShell';
import { PatientDashboardPage } from './PatientDashboardPage';
import { MyAppointmentsPage } from './MyAppointmentsPage';
import { formatClinicDate } from '../utils/date';

// Placeholder — will be replaced when Feature 3 (AI Chat) is implemented
function AssistantPlaceholder() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-container">
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary" aria-hidden="true">
          <rect x="3" y="11" width="18" height="10" rx="2" /><circle cx="12" cy="5" r="2" /><line x1="12" y1="7" x2="12" y2="11" />
        </svg>
      </div>
      <div>
        <h2 className="font-headline text-headline-md text-on-surface mb-1">AI Assistant</h2>
        <p className="font-body text-body-md text-on-surface-variant max-w-sm">
          The conversational booking assistant is coming in Feature 3.
        </p>
      </div>
    </div>
  );
}

export function PatientApp() {
  const clinicDate = formatClinicDate();

  return (
    <PatientShell clinicDate={clinicDate}>
      <Routes>
        <Route index element={<PatientDashboardPage />} />
        <Route path="appointments" element={<MyAppointmentsPage />} />
        <Route path="assistant" element={<AssistantPlaceholder />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Routes>
    </PatientShell>
  );
}
