'use client';

import { useTheme } from 'next-themes';
import { Toaster } from 'sonner';

export function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'dark' ? 'dark' : 'light';

  return (
    <Toaster
      theme={theme}
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast:
            'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] shadow-[var(--shadow-overlay)]',
          description: 'text-[var(--text-secondary)]',
          actionButton:
            'bg-[var(--brand-primary-strong)] text-[var(--brand-primary-foreground)]',
          cancelButton:
            'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
        },
      }}
    />
  );
}
