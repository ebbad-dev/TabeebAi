import { type ButtonHTMLAttributes, type ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  isLoading?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  isLoading,
  disabled,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const base =
    'inline-flex w-full items-center justify-center gap-2 rounded-md px-5 py-3 font-label text-label-lg transition-colors duration-[120ms] ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50';
  const variants = {
    primary: 'bg-primary text-on-primary shadow-sm hover:opacity-95 focus-visible:outline-primary',
    secondary:
      'border border-border bg-surface text-on-surface hover:bg-surface-subtle focus-visible:outline-primary',
    ghost: 'text-primary hover:bg-primary-container focus-visible:outline-primary',
  };
  return (
    <button
      disabled={isLoading || disabled}
      className={`${base} ${variants[variant]} ${className}`}
      {...rest}
    >
      {isLoading ? <LoadingDots /> : children}
    </button>
  );
}

function LoadingDots() {
  return (
    <span className="flex items-center gap-1" aria-label="Loading">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-current animate-bounce"
          style={{ animationDelay: `${i * 100}ms` }}
        />
      ))}
    </span>
  );
}
