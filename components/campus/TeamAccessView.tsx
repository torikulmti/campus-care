'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Crown,
  Database,
  Loader2,
  MailPlus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { CAMPUS_CATEGORIES } from '@/lib/domain/complaints';
import type { AdminCleanupScope } from '@/lib/domain/constants';
import { provisionStaffSchema } from '@/lib/domain/schemas';
import type { ComplaintCategory, UserRole } from '@/lib/domain/types';
import type { AdminUserRecord } from '@/lib/ports/contracts';
import { useCampusData } from '@/lib/providers/CampusDataProvider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const ROLE_LABEL: Record<UserRole, string> = {
  student: 'Student',
  staff: 'Staff',
  admin: 'Admin',
};

function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        role === 'admin' && 'border-brand/40 bg-brand/10 text-brand',
        role === 'staff' && 'border-info/40 bg-info/10 text-info',
        role === 'student' &&
          'border-border bg-surface-muted text-muted-foreground'
      )}
    >
      {ROLE_LABEL[role]}
    </span>
  );
}

function StatusBadges({ person }: { person: AdminUserRecord }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {person.isBootstrapAdmin && (
        <span className="inline-flex items-center gap-1 rounded-full border border-brand/40 bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          Bootstrap
        </span>
      )}
      {!person.isActive ? (
        <span className="rounded-full border border-danger/30 bg-danger/10 px-2 py-0.5 text-xs font-medium text-danger">
          Deactivated
        </span>
      ) : person.pendingActivation ? (
        <span className="rounded-full border border-warning/40 bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning">
          Invite pending
        </span>
      ) : (
        <span className="rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
          Active
        </span>
      )}
    </div>
  );
}

export function TeamAccessView() {
  const {
    user,
    activeProviderId,
    provisionStaffMember,
    listAdminUsers,
    updateAdminUserRole,
    setAdminUserActive,
    resendStaffInvite,
    deleteAdminUser,
    runAdminCleanup,
    seedDemoData,
  } = useCampusData();
  const isLive = activeProviderId === 'http';
  const [people, setPeople] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [cleanupBusy, setCleanupBusy] = useState<
    AdminCleanupScope | 'seed' | null
  >(null);

  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffDepartment, setStaffDepartment] = useState('');
  const [staffSpecialties, setStaffSpecialties] = useState<
    ComplaintCategory[]
  >(['IT']);
  const [savingStaff, setSavingStaff] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setPeople(await listAdminUsers());
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load team members right now.'
      );
    } finally {
      setLoading(false);
    }
  }, [listAdminUsers]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return people;
    return people.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)
    );
  }, [people, search]);

  const applyUpdated = (updated: AdminUserRecord) => {
    setPeople((prev) =>
      prev.map((p) => (p.uid === updated.uid ? updated : p))
    );
  };

  const handleRoleChange = async (person: AdminUserRecord, role: UserRole) => {
    const message =
      role === 'admin'
        ? `Promote ${person.name} (${person.email}) to Admin? They will gain full campus access, including Team & Access.`
        : `Demote ${person.name} (${person.email}) to Student? They lose admin access immediately. Tickets already assigned stay assigned.`;
    if (!window.confirm(message)) {
      return;
    }
    setBusyUid(person.uid);
    try {
      const updated = await updateAdminUserRole(person.uid, role);
      applyUpdated(updated);
      toast.success(`${updated.name} is now ${ROLE_LABEL[updated.role]}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Role update failed.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleActive = async (person: AdminUserRecord) => {
    if (
      person.isActive &&
      !window.confirm(
        `Deactivate ${person.name}? They can no longer sign in or be assigned new tickets until reactivated.`
      )
    ) {
      return;
    }
    setBusyUid(person.uid);
    try {
      const updated = await setAdminUserActive(person.uid, !person.isActive);
      applyUpdated(updated);
      toast.success(
        updated.isActive
          ? `${updated.name} reactivated.`
          : `${updated.name} deactivated — they can no longer sign in or be assigned tickets.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Status update failed.'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleResendInvite = async (person: AdminUserRecord) => {
    setBusyUid(person.uid);
    try {
      await resendStaffInvite(person.uid);
      toast.success(`Invitation sent to ${person.email}.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not resend invitation.'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleDeletePerson = async (person: AdminUserRecord) => {
    if (
      !window.confirm(
        `Delete ${person.name} (${person.email})? This permanently removes their campus profile AND all complaints they submitted (including photos, updates and logs). This cannot be undone.`
      )
    ) {
      return;
    }
    setBusyUid(person.uid);
    try {
      await deleteAdminUser(person.uid);
      toast.success(`${person.name} deleted.`);
      await reload();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Account deletion failed.'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleSeedDemo = async () => {
    if (
      !window.confirm(
        'Seed demo data? This restores the demo students, staff, admin, complaints and timeline updates. Existing records are kept.'
      )
    ) {
      return;
    }
    setCleanupBusy('seed');
    try {
      const result = await seedDemoData();
      const skippedNote =
        result.skippedUsers > 0 || result.skippedComplaints > 0
          ? ` Skipped ${result.skippedUsers} user(s) and ${result.skippedComplaints} complaint(s) due to existing email conflicts.`
          : '';
      toast.success(
        `Demo data seeded: ${result.seededUsers} users, ${result.seededComplaints} complaints, ${result.seededUpdates} updates.${skippedNote}`
      );
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Seeding failed.');
    } finally {
      setCleanupBusy(null);
    }
  };

  const handleCleanup = async (
    scope: AdminCleanupScope,
    title: string,
    detail: string
  ) => {
    if (!window.confirm(`${title}?\n\n${detail}\n\nThis cannot be undone.`)) {
      return;
    }
    setCleanupBusy(scope);
    try {
      const result = await runAdminCleanup(scope);
      const parts = [
        `${result.deletedComplaints} complaint(s)`,
        `${result.deletedUsers} account(s)`,
      ];
      if (result.deletedBlobs > 0) {
        parts.push(`${result.deletedBlobs} image(s)`);
      }
      if (result.skippedUsers > 0) {
        parts.push(
          `${result.skippedUsers} account(s) skipped (still have complaints)`
        );
      }
      toast.success(`${title}: removed ${parts.join(', ')}.`);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cleanup failed.');
    } finally {
      setCleanupBusy(null);
    }
  };

  const toggleSpecialty = (cat: ComplaintCategory) => {
    setStaffSpecialties((prev) =>
      prev.includes(cat)
        ? prev.length > 1
          ? prev.filter((item) => item !== cat)
          : prev
        : [...prev, cat]
    );
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = provisionStaffSchema.safeParse({
      name: staffName,
      email: staffEmail,
      department: staffDepartment,
      specialty: staffSpecialties,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || 'Check staff details.');
      return;
    }
    setSavingStaff(true);
    try {
      const created = await provisionStaffMember(parsed.data);
      const inviteSent = (
        created as typeof created & { inviteSent?: boolean }
      ).inviteSent;
      if (!isLive) {
        toast.success(`${created.name} added in demo mode (no email sent).`);
      } else if (inviteSent === false) {
        toast.error(
          `${created.name} added, but the invitation email failed to send. Use Resend Invite in the list above.`
        );
      } else {
        toast.success(
          `${created.name} added — invitation email sent to ${created.email}. Their Staff portal activates on first sign-in with that exact email.`
        );
      }
      setStaffName('');
      setStaffEmail('');
      setStaffDepartment('');
      setStaffSpecialties(['IT']);
      await reload();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to save staff member.'
      );
    } finally {
      setSavingStaff(false);
    }
  };

  const renderPersonActions = (person: AdminUserRecord) => {
    const isSelf = user?.uid === person.uid;
    const busy = busyUid === person.uid;
    return (
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {person.role !== 'admin' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy || person.isDemoSeed}
            title={
              person.isDemoSeed
                ? 'Demo seed accounts keep fixed roles'
                : undefined
            }
            onClick={() => handleRoleChange(person, 'admin')}
          >
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            Make Admin
          </Button>
        )}
        {person.role === 'admin' && !person.isBootstrapAdmin && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy || isSelf || person.isDemoSeed}
            title={
              isSelf
                ? 'You cannot demote yourself.'
                : person.isDemoSeed
                  ? 'Demo seed accounts keep fixed roles'
                  : undefined
            }
            onClick={() => handleRoleChange(person, 'student')}
          >
            Demote to Student
          </Button>
        )}
        {person.role === 'staff' && isLive && (
          <>
            {person.pendingActivation && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => handleResendInvite(person)}
              >
                <MailPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Resend Invite
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => handleToggleActive(person)}
            >
              {person.isActive ? 'Deactivate' : 'Reactivate'}
            </Button>
          </>
        )}
        {!isSelf && !person.isBootstrapAdmin && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => handleDeletePerson(person)}
            className="text-danger hover:text-danger"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">
          Campus Administration
        </p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Team &amp; Access
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Promote administrators, invite maintenance staff, and manage who can
          sign in. Bootstrap admins from the server environment are always
          administrators and cannot be demoted here.
        </p>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              People &amp; Roles
            </h2>
            <p className="text-xs text-muted-foreground">
              {people.length} account{people.length === 1 ? '' : 's'} on this
              campus portal
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email…"
              className="pl-9"
              aria-label="Search people"
            />
          </div>
        </div>

        {loadError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-danger/20 bg-danger/5 px-5 py-3 text-sm text-danger"
          >
            <span>{loadError}</span>
            <Button type="button" variant="outline" size="sm" onClick={reload}>
              Retry
            </Button>
          </div>
        )}

        {loading ? (
          <p className="flex items-center gap-2 px-5 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading team members…
          </p>
        ) : filtered.length === 0 ? (
          <p className="px-5 py-10 text-sm text-muted-foreground">
            {loadError
              ? 'No team data could be loaded. Use Retry above.'
              : 'No people match your search.'}
          </p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    <th className="px-5 py-3">Person</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((person) => (
                    <tr key={person.uid}>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-foreground">
                          {person.name}
                          {user?.uid === person.uid && (
                            <span className="ml-2 text-xs text-muted-foreground">
                              (you)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {person.email}
                          {person.department
                            ? ` · ${person.department}`
                            : ''}
                          {person.studentId ? ` · ${person.studentId}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <RoleBadge role={person.role} />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadges person={person} />
                      </td>
                      <td className="px-5 py-3.5">
                        {renderPersonActions(person)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {filtered.map((person) => (
                <div key={person.uid} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {person.name}
                        {user?.uid === person.uid && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            (you)
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {person.email}
                      </p>
                      {(person.department || person.studentId) && (
                        <p className="truncate text-xs text-muted-foreground">
                          {[person.department, person.studentId]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                    <RoleBadge role={person.role} />
                  </div>
                  <StatusBadges person={person} />
                  {renderPersonActions(person)}
                </div>
              ))}
            </div>
          </>
        )}

        {!isLive && (
          <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
            Demo seed accounts keep fixed roles — register a local account to
            test promotions.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold text-foreground">
            Add or Promote Maintenance Staff
          </h2>
          <p className="text-xs text-muted-foreground">
            Add a technician&apos;s Gmail or campus email — an invitation is
            emailed automatically. When they sign in via Google or
            Email/Password with that exact email, their Staff portal unlocks.
          </p>
        </div>

        <form onSubmit={handleAddStaff} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="staff-name">Full Name</Label>
              <Input
                id="staff-name"
                placeholder="e.g. Engr. Tariqul Islam"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="staff-email">Email Address</Label>
              <Input
                id="staff-email"
                type="email"
                placeholder="technician@gmail.com"
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="staff-dept">Department</Label>
              <Input
                id="staff-dept"
                placeholder="e.g. Campus IT Support"
                value={staffDepartment}
                onChange={(e) => setStaffDepartment(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-muted-foreground">
                Specialties:
              </span>
              {CAMPUS_CATEGORIES.map((cat) => {
                const active = staffSpecialties.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSpecialty(cat.id)}
                    className={cn(
                      'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                      active
                        ? 'border-brand bg-brand-soft/40 text-foreground'
                        : 'border-border bg-surface text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>

            <Button type="submit" size="sm" disabled={savingStaff}>
              {savingStaff ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{savingStaff ? 'Saving...' : 'Save Staff Member'}</span>
            </Button>
          </div>
        </form>
      </section>

      {isLive && (
        <section className="rounded-2xl border border-danger/30 bg-danger/5 p-5">
          <div className="flex items-start gap-3">
            <Database
              className="mt-0.5 h-5 w-5 shrink-0 text-danger"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                Seed &amp; Cleanup Test Data
              </h2>
              <p className="max-w-2xl text-xs text-muted-foreground">
                Restore the demo dataset or wipe out test accounts and
                complaints. Your account and bootstrap admins are always kept.
                Cleanup cannot be undone.
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-surface p-4">
              <p className="text-sm font-semibold text-foreground">
                Seed Demo Data
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Restore demo students, staff, admin, complaints and timeline
                updates. Safe to run repeatedly.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                disabled={cleanupBusy !== null}
                onClick={handleSeedDemo}
              >
                {cleanupBusy === 'seed' ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Seed Demo Data
              </Button>
            </div>

            <div className="rounded-xl border border-danger/30 bg-surface p-4">
              <p className="text-sm font-semibold text-foreground">
                Wipe Test Data
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Delete ALL complaints and ALL non-bootstrap accounts (students,
                staff, test admins). Your account and bootstrap admins stay.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3 text-danger hover:text-danger"
                disabled={cleanupBusy !== null}
                onClick={() =>
                  handleCleanup(
                    'wipe-test-data',
                    'Wipe test data',
                    'This deletes every complaint and every non-bootstrap account except your own. Your account and bootstrap admins are kept.'
                  )
                }
              >
                {cleanupBusy === 'wipe-test-data' ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Wipe Test Data
              </Button>
            </div>

            <div className="rounded-xl border border-border bg-surface p-4">
              <p className="text-sm font-semibold text-foreground">
                Remove Demo Seed Data
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Delete only the seeded demo users (demo-*) and seeded
                complaints. Real accounts stay.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                disabled={cleanupBusy !== null}
                onClick={() =>
                  handleCleanup(
                    'demo-seed',
                    'Remove demo seed data',
                    'This deletes only demo seed users and seeded complaints.'
                  )
                }
              >
                {cleanupBusy === 'demo-seed' ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Remove Demo Seed
              </Button>
            </div>

            <div className="rounded-xl border border-border bg-surface p-4">
              <p className="text-sm font-semibold text-foreground">
                Delete All Complaints
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Delete every complaint and its photos, updates and notification
                logs. Accounts stay.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                disabled={cleanupBusy !== null}
                onClick={() =>
                  handleCleanup(
                    'all-complaints',
                    'Delete all complaints',
                    'This deletes every complaint, attachment, timeline update and notification log.'
                  )
                }
              >
                {cleanupBusy === 'all-complaints' ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Delete All Complaints
              </Button>
            </div>

            <div className="rounded-xl border border-border bg-surface p-4">
              <p className="text-sm font-semibold text-foreground">
                Delete Student &amp; Staff Accounts
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Delete every student and staff profile that has no complaints.
                Admin accounts stay.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                disabled={cleanupBusy !== null}
                onClick={() =>
                  handleCleanup(
                    'non-admin-users',
                    'Delete student & staff accounts',
                    'This deletes every student and staff profile that has no complaints.'
                  )
                }
              >
                {cleanupBusy === 'non-admin-users' ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Delete Non-Admin Accounts
              </Button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
