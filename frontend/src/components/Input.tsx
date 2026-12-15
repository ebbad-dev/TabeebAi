import { type InputHTMLAttributes, forwardRef } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { error, className = '', ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      className={`w-full rounded-md border bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 transition-colors duration-[120ms] ${
        error
          ? 'border-error focus:border-error focus:ring-error/20'
          : 'border-border focus:border-primary focus:ring-primary/20'
      } ${className}`}
      {...rest}
    />
  );
});
