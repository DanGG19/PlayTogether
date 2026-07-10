'use client';

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

interface AnimatedCardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  delay?: number;
  as?: 'div' | 'article' | 'section';
}

export function AnimatedCard({
  children,
  className = '',
  hover = false,
  delay = 0,
  as = 'div',
}: Readonly<AnimatedCardProps>) {
  const Component = motion[as];

  return (
    <Component
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay, ease: 'easeOut' }}
      whileHover={
        hover ? { y: -2, borderColor: 'rgba(255,255,255,0.18)' } : undefined
      }
      className={`surface-glass rounded-2xl ${className}`}
    >
      {children}
    </Component>
  );
}
