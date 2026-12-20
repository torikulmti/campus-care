import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 py-16 text-center text-[var(--text-primary)]"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 shadow-[var(--shadow-card)]">
        <div
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--brand-tint-border)] bg-[var(--brand-tint)] text-[var(--brand-primary-strong)] dark:text-[var(--brand-primary)]"
          aria-hidden="true"
        >
          <Compass className="h-6 w-6" />
        </div>
        <p className="mt-5 font-mono-tabular text-xs font-medium tracking-wider uppercase text-[var(--text-muted)]">
          404 · Page Not Found
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          Campus page not found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          The route you requested does not exist or has moved within Smart Campus IS.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Button asChild>
            <Link href="/dashboard">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Dashboard
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/login">Sign In</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
