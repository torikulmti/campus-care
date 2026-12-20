'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  BadgeCheck,
  BellRing,
  Building2,
  CalendarDays,
  Check,
  IdCard,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Save,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  computeDashboardMetrics,
  formatShortDate,
  resolveNotificationEmails,
} from '@/lib/domain/complaints';
import { ROLE_METADATA } from '@/lib/domain/rbac';
import {
  updateProfileSchema,
  type UpdateProfileFormValues,
  type UpdateProfileInput,
} from '@/lib/domain/schemas';
import type { NotificationEmailTarget, UserRole } from '@/lib/domain/types';
import { useCampusData } from '@/lib/providers/CampusDataProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const ROLE_PROFILE_META: Record<
  UserRole,
  {
    idLabel: string;
    idPlaceholder: string;
    deptLabel: string;
    deptPlaceholder: string;
    primaryLink: string;
    primaryLabel: string;
  }
> = {
  student: {
    idLabel: 'Student ID',
    idPlaceholder: '0872320005101053-(CT) (CT)',
    deptLabel: 'Academic Department',
    deptPlaceholder: 'Computer Science & Engineering',
    primaryLink: '/complaints',
    primaryLabel: 'View My Complaints',
  },
  staff: {
    idLabel: 'Staff / Technician ID',
    idPlaceholder: 'RMU-STF-IT-04',
    deptLabel: 'Maintenance Unit',
    deptPlaceholder: 'Campus IT & Electrical Maintenance',
    primaryLink: '/assigned',
    primaryLabel: 'Open Assigned Queue',
  },
  admin: {
    idLabel: 'Admin / Employee ID',
    idPlaceholder: 'RMU-ADM-01',
    deptLabel: 'Operations Office',
    deptPlaceholder: 'Campus Facilities & Operations',
    primaryLink: '/manage',
    primaryLabel: 'Manage All Complaints',
  },
};

const NOTIFICATION_CHANNEL_OPTIONS: Array<{
  value: NotificationEmailTarget;
  label: string;
  hint: string;
}> = [
  {
    value: 'login',
    label: 'Login Email Only',
    hint: 'Send complaint updates to your sign-in email.',
  },
  {
    value: 'university',
    label: 'University / Working Email',
    hint: 'Route all alerts to your institutional/working email.',
  },
  {
    value: 'both',
    label: 'Both Addresses',
    hint: 'Deliver notifications to both your login and university emails.',
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AccountView() {
  const {
    user,
    complaints,
    updateUserProfile,
    signOut,
    activeProviderId,
    getLinkedProviders,
    linkGoogleAccount,
    linkEmailPassword,
  } = useCampusData();
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);
  const [linkedProviders, setLinkedProviders] = useState<string[]>([]);
  const [linkPassword, setLinkPassword] = useState('');
  const [busyLink, setBusyLink] = useState<string | null>(null);

  useEffect(() => {
    setLinkedProviders(getLinkedProviders());
  }, [user?.uid, getLinkedProviders]);

  const refreshProviders = () => setLinkedProviders(getLinkedProviders());

  const handleLinkGoogle = async () => {
    if (
      !window.confirm(
        `Link a Google account to ${user?.email ?? 'this account'}? Pick the Google account that uses this same email address.`
      )
    ) {
      return;
    }
    setBusyLink('google');
    try {
      await linkGoogleAccount();
      refreshProviders();
      toast.success('Google account linked. You can now sign in with Google too.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not link Google account.');
    } finally {
      setBusyLink(null);
    }
  };

  const handleLinkPassword = async () => {
    if (linkPassword.length < 8) {
      toast.error('Use at least 8 characters for the new password.');
      return;
    }
    setBusyLink('password');
    try {
      await linkEmailPassword(linkPassword);
      setLinkPassword('');
      refreshProviders();
      toast.success('Password added. You can now sign in with email + password too.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add password.');
    } finally {
      setBusyLink(null);
    }
  };

  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<UpdateProfileInput, unknown, UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    values: {
      name: user?.name ?? '',
      studentId: user?.studentId ?? '',
      department: user?.department ?? '',
      universityEmail: user?.universityEmail ?? '',
      notificationChannel: user?.notificationChannel ?? 'login',
    },
  });

  const watchedUniversityEmail = useWatch({
    control,
    name: 'universityEmail',
  });
  const watchedChannel = useWatch({
    control,
    name: 'notificationChannel',
  });

  const stats = useMemo(() => {
    const m = computeDashboardMetrics(complaints);
    if (user?.role === 'admin') {
      return [
        { label: 'Campus Tickets', value: String(m.total) },
        { label: 'Needs Triage', value: String(m.unassignedCount) },
        { label: 'Resolution Rate', value: `${m.resolutionRate}%` },
      ];
    }
    if (user?.role === 'staff') {
      return [
        { label: 'Assigned Queue', value: String(m.total) },
        { label: 'Awaiting Student', value: String(m.awaitingVerification) },
        { label: 'Completed', value: String(m.resolved) },
      ];
    }
    const openCount = m.total - m.resolved;
    return [
      { label: 'Submitted', value: String(m.total) },
      { label: 'Open / Active', value: String(openCount) },
      { label: 'Resolved', value: String(m.resolved) },
    ];
  }, [complaints, user?.role]);

  if (!user) return null;

  const roleMeta = ROLE_METADATA[user.role];
  const roleFields = ROLE_PROFILE_META[user.role];
  const activeRecipients = resolveNotificationEmails({
    email: user.email,
    universityEmail: watchedUniversityEmail,
    notificationChannel: watchedChannel,
  });

  const onSubmit = async (values: UpdateProfileFormValues) => {
    try {
      await updateUserProfile(values);
      setHasSaved(true);
      toast.success('Profile and notification preferences saved.');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to save profile.'
      );
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      toast.error('Sign-out failed. Please try again.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Identity Hero Card */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="h-2 w-full bg-brand" aria-hidden="true" />
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-brand-soft/45 text-lg font-bold tracking-tight text-brand sm:h-20 sm:w-20 sm:text-xl">
              {user.photoURL && !avatarFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.photoURL}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{getInitials(user.name)}</span>
              )}
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {user.name}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-brand/30 bg-brand-soft/40 px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                  <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                  {roleMeta.label}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{user.email}</span>
                </span>
                {user.studentId && (
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                    <IdCard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {user.studentId}
                  </span>
                )}
                {user.department && (
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {user.department}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Live Portal Activity Strip */}
          <dl className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-surface-muted/50 sm:min-w-[300px]">
            {stats.map((item) => (
              <div key={item.label} className="px-3.5 py-2.5 text-center">
                <dt className="text-[11px] font-medium text-muted-foreground">
                  {item.label}
                </dt>
                <dd className="mt-0.5 font-mono-tabular text-lg font-bold text-foreground">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-6"
        >
          {/* Card 1: Campus Identity */}
          <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-foreground">
                Campus Identity Details
              </h2>
              <p className="text-xs text-muted-foreground">
                Keep your display name, university ID, and department accurate
                for faster ticket routing.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-name">Full Name</Label>
              <Input
                id="profile-name"
                aria-invalid={Boolean(errors.name)}
aria-describedby={errors.name ? 'profile-name-error' : undefined}
                {...register('name')}
              />
              {errors.name && (
                <p id="profile-name-error" className="text-xs text-danger">{errors.name.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="profile-id">{roleFields.idLabel}</Label>
                <Input
                  id="profile-id"
                  placeholder={roleFields.idPlaceholder}
                  aria-invalid={Boolean(errors.studentId)}
aria-describedby={errors.studentId ? 'profile-id-error' : undefined}
                  {...register('studentId')}
                />
                {errors.studentId && (
                  <p id="profile-id-error" className="text-xs text-danger">
                    {errors.studentId.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-department">
                  {roleFields.deptLabel}
                </Label>
                <Input
                  id="profile-department"
                  placeholder={roleFields.deptPlaceholder}
                  aria-invalid={Boolean(errors.department)}
aria-describedby={errors.department ? 'profile-department-error' : undefined}
                  {...register('department')}
                />
                {errors.department && (
                  <p id="profile-department-error" className="text-xs text-danger">
                    {errors.department.message}
                  </p>
                )}
              </div>
            </div>

            {user.role === 'staff' &&
              user.specialty &&
              user.specialty.length > 0 && (
                <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Wrench className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    <span>Assigned Maintenance Specialties</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {user.specialty.map((spec) => (
                      <span
                        key={spec}
                        className="rounded-md border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-foreground"
                      >
                        {spec}
                      </span>
                    ))}
                  </div>
                </div>
              )}
          </section>

          {/* Card 2: Dual-Email & Notification Routing */}
          <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Mail className="h-4 w-4 text-brand" aria-hidden="true" />
                  Email Addresses &amp; Alert Routing
                </h2>
                <p className="text-xs text-muted-foreground">
                  Signed in with a personal Gmail? Add your university or
                  working email and choose where updates arrive.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="profile-email"
                  className="inline-flex items-center gap-1.5"
                >
                  <span>Sign-In Email</span>
                  <Lock
                    className="h-3 w-3 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Label>
                <Input
                  id="profile-email"
                  value={user.email}
                  disabled
                  className="opacity-75"
                />
                <p className="text-[11px] text-muted-foreground">
                  Locked to your verified Google / password sign-in identity.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-uni-email">
                  University / Working Email (Optional)
                </Label>
                <Input
                  id="profile-uni-email"
                  type="email"
                  placeholder="2023018@rmu.edu.bd"
                  aria-invalid={Boolean(errors.universityEmail)}
aria-describedby={errors.universityEmail ? 'profile-uni-email-error' : undefined}
                  {...register('universityEmail')}
                />
                {errors.universityEmail ? (
                  <p id="profile-uni-email-error" className="text-xs text-danger">
                    {errors.universityEmail.message}
                  </p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    Institutional or secondary inbox for campus notices.
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <Label className="flex items-center gap-1.5">
                <BellRing className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                <span>Notification Delivery Preference</span>
              </Label>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {NOTIFICATION_CHANNEL_OPTIONS.map((option) => {
                  const selected = watchedChannel === option.value;
                  const disabled =
                    option.value !== 'login' && !watchedUniversityEmail?.trim();
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      disabled={disabled}
                      onClick={() =>
                        setValue('notificationChannel', option.value, {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      className={cn(
                        'relative rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        selected
                          ? 'border-brand bg-brand-soft/35 text-foreground'
                          : 'border-border bg-surface-muted/45 text-muted-foreground hover:bg-surface-muted',
                        disabled && 'cursor-not-allowed opacity-50'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-foreground">
                          {option.label}
                        </p>
                        {selected && (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-brand"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <p className="mt-1 text-[11px] leading-snug">
                        {option.hint}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/50 px-3.5 py-2.5 text-xs">
                <span className="text-muted-foreground">
                  Active alert recipient(s):
                </span>
                <span className="font-medium text-foreground">
                  {activeRecipients.join(', ')}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
              <span className="text-xs text-muted-foreground">
                {isDirty
                  ? 'You have unsaved changes.'
                  : hasSaved
                    ? 'All changes saved.'
                    : 'No changes yet.'}
              </span>
              <Button type="submit" disabled={isSubmitting || !isDirty}>
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{isSubmitting ? 'Saving...' : 'Save Changes'}</span>
              </Button>
            </div>
          </section>
        </form>

        {/* Right Rail: Portal Role & Session */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-foreground">
                Portal Access &amp; Session
              </h2>
            </div>

            <dl className="mt-4 space-y-3.5 text-xs">
              <div>
                <dt className="text-muted-foreground">Assigned Portal</dt>
                <dd className="mt-0.5 font-semibold text-foreground">
                  {roleMeta.label} · {roleMeta.portalTitle}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Permissions</dt>
                <dd className="mt-0.5 leading-relaxed text-foreground">
                  {roleMeta.summary}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-3">
                <dt className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Member Since</span>
                </dt>
                <dd className="font-mono-tabular font-medium text-foreground">
                  {formatShortDate(user.createdAt)}
                </dd>
              </div>
            </dl>

            <div className="mt-5 space-y-2.5 border-t border-border pt-4">
              <Button asChild variant="secondary" className="w-full justify-between">
                <Link href={roleFields.primaryLink}>
                  <span>{roleFields.primaryLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleSignOut}
                className="w-full"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out / Switch Account
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center gap-2.5">
              <Link2 className="h-4 w-4 text-brand" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-foreground">
                Linked Sign-In Methods
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Link Google and email/password to the same account so either
              method signs you in as you — no duplicate accounts.
            </p>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Google</p>
                  <p className="text-xs text-muted-foreground">
                    {linkedProviders.includes('google.com')
                      ? 'Linked — sign in with Google anytime'
                      : 'Not linked yet'}
                  </p>
                </div>
                {!linkedProviders.includes('google.com') &&
                  activeProviderId !== 'local' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyLink !== null}
                    onClick={handleLinkGoogle}
                  >
                    {busyLink === 'google' ? 'Linking…' : 'Link Google'}
                  </Button>
                )}
              </div>
              <div className="space-y-2 border-t border-border pt-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Email + Password
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {linkedProviders.includes('password')
                        ? 'Linked — password sign-in is on'
                        : 'Add a password to this account'}
                    </p>
                  </div>
                </div>
                {!linkedProviders.includes('password') &&
                  activeProviderId !== 'local' && (
                  <div className="flex gap-2">
                    <Input
                      type="password"
                      autoComplete="new-password"
                      placeholder="New password (8+ chars)"
                      value={linkPassword}
                      onChange={(e) => setLinkPassword(e.target.value)}
                      aria-label="New password for linking"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyLink !== null}
                      onClick={handleLinkPassword}
                    >
                      {busyLink === 'password' ? 'Linking…' : 'Add Password'}
                    </Button>
                  </div>
                )}
                {activeProviderId === 'local' && (
                  <p className="text-[11px] text-muted-foreground">
                    Demo mode: linking controls apply to live accounts.
                  </p>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
