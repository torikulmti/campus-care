'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', ...props }, ref) => {
    return (
      <input
        type={type}
        ref={ref}
        className={cn(
          'flex h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors duration-150 hover:border-[var(--border-strong)] focus-visible:border-[var(--brand-primary)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--brand-primary)] disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-[var(--status-destructive)]',
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';
