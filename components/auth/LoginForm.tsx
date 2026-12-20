'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { toast } from 'sonner';
import {
  loginCredentialsSchema,
  resetPasswordSchema,
  type LoginCredentialsFormValues,
} from '@/lib/domain/schemas';
import type { UserProfile } from '@/lib/domain/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface LoginFormProps {
  onSubmitCredentials: (
    values: LoginCredentialsFormValues
  ) => Promise<UserProfile>;
  onResetPassword?: (email: string) => Promise<void>;
  onSuccess: (profile: UserProfile) => void;
}

export function LoginForm({
  onSubmitCredentials,
  onResetPassword,
  onSuccess,
}: LoginFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [sendingReset, setSendingReset] = useState(false);
  const [showResetPanel, setShowResetPanel] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  const {
    register,
    getValues,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginCredentialsFormValues>({
    resolver: zodResolver(loginCredentialsSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginCredentialsFormValues) => {
    setFormError(null);
    try {
      const profile = await onSubmitCredentials(values);
      toast.success(`Welcome back, ${profile.name}`);
      onSuccess(profile);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to sign in right now.'
      );
    }
  };

  const openResetPanel = () => {
    setFormError(null);
    setResetEmail(getValues('email') || '');
    setShowResetPanel(true);
  };

  const handleForgotPassword = async () => {
    if (!onResetPassword) return;
    setFormError(null);
    const parsed = resetPasswordSchema.safeParse({ email: resetEmail });
    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message || 'Enter a valid email address.'
      );
      return;
    }

    setSendingReset(true);
    try {
      await onResetPassword(parsed.data.email);
      toast.success(
        `Password reset link sent to ${parsed.data.email}. Check your inbox.`
      );
      setShowResetPanel(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to send password reset email.'
      );
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-xs text-danger"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="login-email">Campus Email</Label>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder="name@rmu.edu.bd"
          aria-invalid={Boolean(errors.email)}
aria-describedby={errors.email ? 'login-email-error' : undefined}
          {...register('email')}
        />
        {errors.email && (
          <p id="login-email-error" className="text-xs text-danger">{errors.email.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="login-password">Password</Label>
          {onResetPassword && (
            <button
              type="button"
              disabled={sendingReset || isSubmitting}
              onClick={openResetPanel}
              aria-expanded={showResetPanel}
              className="text-xs font-medium text-brand underline-offset-4 hover:underline disabled:opacity-50"
            >
              Forgot password?
            </button>
          )}
        </div>
        <div className="relative">
          <Input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            className="pr-10"
            aria-invalid={Boolean(errors.password)}
aria-describedby={errors.password ? 'login-password-error' : undefined}
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {errors.password && (
          <p id="login-password-error" className="text-xs text-danger">{errors.password.message}</p>
        )}
      </div>

      {showResetPanel && onResetPassword && (
        <div className="space-y-2.5 rounded-lg border border-border bg-surface-muted/40 p-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="reset-email">Reset email</Label>
            <Input
              id="reset-email"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleForgotPassword();
                }
              }}
              type="email"
              autoComplete="email"
              placeholder="name@rmu.edu.bd"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              disabled={sendingReset}
              onClick={handleForgotPassword}
            >
              {sendingReset ? 'Sending…' : 'Send reset link'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={sendingReset}
              onClick={() => setShowResetPanel(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        disabled={isSubmitting}
        className="w-full"
      >
        {isSubmitting ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <LogIn className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{isSubmitting ? 'Signing in...' : 'Sign in'}</span>
      </Button>
    </form>
  );
}
