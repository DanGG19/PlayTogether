import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: Readonly<EmptyStateProps>) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-8 text-center">
      {icon && (
        <div className="text-[var(--text-muted)]">{icon}</div>
      )}

      <p className="text-sm font-medium text-[var(--text-secondary)]">
        {title}
      </p>

      {description && (
        <p className="max-w-xs text-xs text-[var(--text-muted)]">
          {description}
        </p>
      )}

      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
