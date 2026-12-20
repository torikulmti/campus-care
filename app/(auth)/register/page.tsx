'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { getDefaultRouteForRole } from '@/lib/domain/rbac';
import type { UserProfile } from '@/lib/domain/types';
import { useCampusData } from '@/lib/providers/CampusDataProvider';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { RegisterStudentForm } from '@/components/auth/RegisterStudentForm';

function RegisterPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const invitedEmail = searchParams?.get('email') ?? '';
  const { registerStudent, signInWithGoogle } = useCampusData();

  const handleRegistered = (profile: UserProfile) => {
    router.replace(getDefaultRouteForRole(profile.role));
  };

  return (
    <div className="space-y-6 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-8">
      <div className="space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">
          {invitedEmail ? 'Staff Invitation' : 'Student Registration'}
        </p>
        <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
          {invitedEmail
            ? 'Activate Your Staff Account'
            : 'Create Your Student Account'}
        </h2>
        <p className="text-sm text-muted-foreground">
          {invitedEmail
            ? 'Create your account with the invited email below to activate your maintenance staff portal.'
            : 'Register once to submit complaints with photo evidence and follow every repair update.'}
        </p>
      </div>

      <GoogleSignInButton
        onSignIn={signInWithGoogle}
        onSuccess={handleRegistered}
        label={invitedEmail ? 'Continue with Google' : 'Quick Sign Up with Google'}
      />

      <div className="relative flex items-center py-1">
        <div className="flex-1 border-t border-border" />
        <span className="px-3 text-xs uppercase tracking-wider text-muted-foreground">
          Or register with university ID
        </span>
        <div className="flex-1 border-t border-border" />
      </div>

      {invitedEmail && (
        <p className="rounded-lg border border-brand/30 bg-brand/5 px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
          Staff invitation for <strong>{invitedEmail}</strong> — sign in with
          this exact email (Google or the form below) to activate your staff
          portal.
        </p>
      )}

      <RegisterStudentForm
        inviteMode={Boolean(invitedEmail)}
        initialEmail={invitedEmail}
        onRegister={registerStudent}
        onSuccess={handleRegistered}
      />

      <p className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
        Already have a Student, Staff, or Admin account?{' '}
        <Link
          href="/login"
          className="font-semibold text-brand underline-offset-4 hover:underline"
        >
          Sign In
        </Link>
      </p>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="h-96 rounded-2xl bg-surface" />}>
      <RegisterPageContent />
    </Suspense>
  );
}
