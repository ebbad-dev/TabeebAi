import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-surface px-6 py-14 text-center">
      <Icon className="h-8 w-8 text-muted-text" aria-hidden="true" />
      <p className="font-medium text-dark-navy">{title}</p>
      {description && <p className="text-sm text-muted-text">{description}</p>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-error-container bg-error-container/40 px-6 py-10 text-center">
      <p className="font-medium text-error">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="text-sm font-semibold text-primary underline">
          Try again
        </button>
      )}
    </div>
  );
}
