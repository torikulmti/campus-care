'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
} from 'lucide-react';
import { RouteGuard } from '@/components/guards/RouteGuard';
import { ThemeToggle } from '@/components/campus/ThemeToggle';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <RouteGuard mode="guest">
        <div className="grid min-h-screen grid-cols-1 bg-background text-foreground lg:grid-cols-12">
          {/* Left Editorial Brand Surface */}
          <aside className="auth-editorial-surface hidden border-r border-border p-10 lg:col-span-5 lg:flex lg:flex-col lg:justify-between xl:p-12">
            <div>
              <Link
                href="/login"
                className="inline-flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-brand"
              >
                <div
                  className="brand-gradient flex h-9 w-9 items-center justify-center rounded-lg text-white"
                  aria-hidden="true"
                >
                  <Building2 className="h-5 w-5" />
                </div>
                <span className="font-display text-lg font-bold tracking-tight text-foreground">
                  Smart Campus IS
                </span>
              </Link>

              <div className="mt-14 max-w-md space-y-4">
                <p className="font-mono-tabular text-xs font-medium uppercase tracking-wider text-brand">
                  Rabindra Maitree University
                </p>
                <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
                  Multi-Role Campus Service Portal
                </h1>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  Strictly isolated workspaces for Students, Maintenance Staff,
                  and Campus Administrators—from photo-backed reporting to
                  technician dispatch and resolution audits.
                </p>
              </div>

              <ul className="mt-10 space-y-5">
                <li className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-brand">
                    <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Student Portal
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      Upload up to 3 verified photos per issue and track only
                      your own submissions in real time.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-brand">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Campus Maintenance Staff
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      Dedicated technician queue showing strictly assigned
                      repairs with live status updates.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-brand">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Campus Administration
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      Full triage queue, staff assignment, CSV reporting, and
                      department workload matrices.
                    </p>
                  </div>
                </li>
              </ul>
            </div>

            <div className="border-t border-border pt-5 text-xs text-muted-foreground">
              Department of Computer Science &amp; Engineering · Smart Campus
              Initiative
            </div>
          </aside>

          {/* Right Interactive Auth Surface */}
          <div className="relative flex min-h-screen flex-col lg:col-span-7">
            <header className="flex h-14 items-center justify-between gap-4 border-b border-border bg-surface/90 px-4 backdrop-blur-xs lg:hidden">
              <div className="flex items-center gap-2.5">
                <div
                  className="brand-gradient flex h-8 w-8 items-center justify-center rounded-lg text-white"
                  aria-hidden="true"
                >
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold tracking-tight text-foreground">
                    Smart Campus IS
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    Rabindra Maitree University
                  </p>
                </div>
              </div>

              <ThemeToggle />
            </header>

            <div className="hidden lg:absolute lg:top-6 lg:right-8 lg:block">
              <ThemeToggle />
            </div>

            <main
              id="main-content"
              className="flex flex-1 items-center justify-center px-4 py-6 sm:px-8 sm:py-10"
            >
              <div className="w-full max-w-[440px]">{children}</div>
            </main>
          </div>
        </div>
      </RouteGuard>
    </Suspense>
  );
}
