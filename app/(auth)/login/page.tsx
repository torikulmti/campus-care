'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  canAccessRoute,
  getDefaultRouteForRole,
  sanitizeNextPath,
} from '@/lib/domain/rbac';
import type { UserProfile } from '@/lib/domain/types';
import { useCampusData } from '@/lib/providers/CampusDataProvider';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { LoginForm } from '@/components/auth/LoginForm';

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signInWithGoogle, signInWithCredentials, sendPasswordReset } =
    useCampusData();

  const nextParam = searchParams?.get('next') ?? null;

  const handleAuthenticated = (profile: UserProfile) => {
    const candidate = sanitizeNextPath(nextParam);
    const { allowed } = canAccessRoute(profile, candidate);
    router.replace(allowed ? candidate : getDefaultRouteForRole(profile.role));
  };

  return (
    <div className="space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-8">
      <div className="space-y-1">
        <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          Sign in to your account
        </h2>
        <p className="text-sm text-muted-foreground">
          Enter your university credentials or continue with Google.
        </p>
      </div>

      {/* Primary Credentials Form */}
      <LoginForm
        onSubmitCredentials={signInWithCredentials}
        onResetPassword={sendPasswordReset}
        onSuccess={handleAuthenticated}
      />

      <div className="relative flex items-center">
        <div className="flex-1 border-t border-border" />
        <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          or
        </span>
        <div className="flex-1 border-t border-border" />
      </div>

      {/* Authentic Google Sign-In */}
      <GoogleSignInButton
        onSignIn={signInWithGoogle}
        onSuccess={handleAuthenticated}
        label="Continue with Google"
      />

      <p className="text-center text-xs text-muted-foreground">
        New student at Rabindra Maitree University?{' '}
        <Link
          href="/register"
          className="font-semibold text-brand underline-offset-4 hover:underline"
        >
          Create student account
        </Link>
      </p>

    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-surface" />}>
      <LoginPageContent />
    </Suspense>
  );
}
