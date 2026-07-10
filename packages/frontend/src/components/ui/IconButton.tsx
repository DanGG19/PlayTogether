'use client';

import type {
  ComponentPropsWithoutRef,
  ReactNode,
} from 'react';
import { motion } from 'framer-motion';

type IconButtonVariant = 'solid' | 'outline' | 'ghost' | 'danger';

type MotionButtonProps = ComponentPropsWithoutRef<
  typeof motion.button
>;

interface IconButtonProps
  extends Omit<MotionButtonProps, 'className' | 'children'> {
  children: ReactNode;
  variant?: IconButtonVariant;
  className?: string;
}

const variantClasses: Record<IconButtonVariant, string> = {
  solid:
    'bg-[var(--accent-emerald)] text-black hover:brightness-110',
  outline:
    'border border-white/15 text-[var(--text-primary)] hover:border-white/30 hover:bg-white/[0.04]',
  ghost:
    'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.05]',
  danger:
    'border border-[var(--accent-rose)]/40 text-[var(--accent-rose)] hover:bg-[var(--accent-rose)]/10',
};

export function IconButton({
  children,
  variant = 'outline',
  className = '',
  disabled,
  ...props
}: Readonly<IconButtonProps>) {
  return (
    <motion.button
      type="button"
      whileHover={disabled ? undefined : { scale: 1.03 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
}