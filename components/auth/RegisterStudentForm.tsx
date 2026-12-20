'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Eye, EyeOff, Loader2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import {
  registerStudentSchema,
  type RegisterStudentFormValues,
} from '@/lib/domain/schemas';
import type { UserProfile } from '@/lib/domain/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface RegisterStudentFormProps {
  inviteMode?: boolean;
  initialEmail?: string;
  onRegister: (values: {
    name: string;
    email: string;
    studentId: string;
    department: string;
    password: string;
  }) => Promise<UserProfile>;
  onSuccess: (profile: UserProfile) => void;
}

export function RegisterStudentForm({
  inviteMode = false,
  initialEmail = '',
  onRegister,
  onSuccess,
}: RegisterStudentFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterStudentFormValues>({
    resolver: zodResolver(registerStudentSchema),
    defaultValues: {
      name: '',
      email: initialEmail,
      studentId: '',
      department: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: RegisterStudentFormValues) => {
    setFormError(null);
    if (!inviteMode) {
      if (!values.studentId?.trim()) {
        setError('studentId', { message: 'Enter your university Student ID.' });
        return;
      }
      if (!values.department?.trim()) {
        setError('department', { message: 'Select or enter your academic department.' });
        return;
      }
    }
    try {
      const profile = await onRegister({
        name: values.name,
        email: values.email,
        studentId: values.studentId ?? '',
        department: values.department ?? '',
        password: values.password,
      });
      toast.success(`Student account created for ${profile.name}`);
      onSuccess(profile);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to complete registration.'
      );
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="reg-name">Full Name</Label>
          <Input
            id="reg-name"
            autoComplete="name"
            placeholder="e.g. Ayesha Siddiqua"
            aria-invalid={Boolean(errors.name)}
aria-describedby={errors.name ? 'reg-name-error' : undefined}
            {...register('name')}
          />
          {errors.name && (
            <p id="reg-name-error" className="text-xs text-danger">{errors.name.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-student-id">
            {inviteMode ? 'Staff ID (optional)' : 'University Student ID'}
          </Label>
          <Input
            id="reg-student-id"
            placeholder="RMU-CSE-2024-042"
            aria-invalid={Boolean(errors.studentId)}
aria-describedby={errors.studentId ? 'reg-student-id-error' : undefined}
            {...register('studentId')}
          />
          {errors.studentId && (
            <p id="reg-student-id-error" className="text-xs text-danger">{errors.studentId.message}</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="reg-email">Campus Email</Label>
          <Input
            id="reg-email"
            type="email"
            autoComplete="email"
            placeholder="student@rmu.edu.bd"
            aria-invalid={Boolean(errors.email)}
aria-describedby={errors.email ? 'reg-email-error' : undefined}
            {...register('email')}
          />
          {errors.email && (
            <p id="reg-email-error" className="text-xs text-danger">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-department">Academic Department</Label>
          <Input
            id="reg-department"
            placeholder="Computer Science & Engineering"
            aria-invalid={Boolean(errors.department)}
aria-describedby={errors.department ? 'reg-department-error' : undefined}
            {...register('department')}
          />
          {errors.department && (
            <p id="reg-department-error" className="text-xs text-danger">{errors.department.message}</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="reg-password">Password</Label>
          <div className="relative">
            <Input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              className="pr-10"
              aria-invalid={Boolean(errors.password)}
aria-describedby={errors.password ? 'reg-password-error' : undefined}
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
            <p id="reg-password-error" className="text-xs text-danger">{errors.password.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-confirm-password">Confirm Password</Label>
          <Input
            id="reg-confirm-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Repeat password"
            aria-invalid={Boolean(errors.confirmPassword)}
aria-describedby={errors.confirmPassword ? 'reg-confirm-password-error' : undefined}
            {...register('confirmPassword')}
          />
          {errors.confirmPassword && (
            <p id="reg-confirm-password-error" className="text-xs text-danger">
              {errors.confirmPassword.message}
            </p>
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {inviteMode
          ? 'Your staff role activates automatically when you sign in with this exact email.'
          : 'Self-registration provisions an isolated Student account. Staff and Administrator roles are provisioned solely by university IT administration.'}
      </p>

      <Button
        type="submit"
        size="lg"
        disabled={isSubmitting}
        className="w-full"
      >
        {isSubmitting ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <UserPlus className="h-4 w-4" aria-hidden="true" />
        )}
        <span>
          {isSubmitting ? 'Creating Student Account...' : 'Create Student Account'}
        </span>
      </Button>
    </form>
  );
}
