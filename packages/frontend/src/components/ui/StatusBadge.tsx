import type { ReactNode } from 'react';

type BadgeTone =
  | 'neutral'
  | 'emerald'
  | 'violet'
  | 'rose'
  | 'outline';

const toneClasses: Record<BadgeTone, string> = {
  neutral:
    'border-white/10 bg-white/[0.06] text-[var(--text-secondary)]',
  emerald:
    'border-[var(--accent-emerald)]/30 bg-[var(--accent-emerald)]/10 text-[var(--accent-emerald)]',
  violet:
    'border-[var(--accent-violet)]/30 bg-[var(--accent-violet)]/10 text-[var(--accent-violet)]',
  rose: 'border-[var(--accent-rose)]/30 bg-[var(--accent-rose)]/10 text-[var(--accent-rose)]',
  outline:
    'border-white/15 bg-transparent text-[var(--text-secondary)]',
};

interface StatusBadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}

export function StatusBadge({
  children,
  tone = 'neutral',
  dot = false,
  className = '',
}: Readonly<StatusBadgeProps>) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium leading-none ${toneClasses[tone]} ${className}`}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-current"
        />
      )}
      {children}
    </span>
  );
}
