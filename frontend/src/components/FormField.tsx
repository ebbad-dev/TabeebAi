import type { ReactNode } from 'react';

interface FormFieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  children: ReactNode;
}

export function FormField({ label, htmlFor, error, children }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="font-label text-label-lg text-on-surface">
        {label}
      </label>
      {children}
      {error && <p className="font-body text-body-sm text-error">{error}</p>}
    </div>
  );
}
