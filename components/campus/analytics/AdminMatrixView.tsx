'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Minus } from 'lucide-react';
import {
  computeDepartmentMatrix,
  computeStaffWorkloadMatrix,
} from '@/lib/domain/complaints';
import { getRoleAccessMatrix } from '@/lib/domain/rbac';
import { useCampusData } from '@/lib/providers/CampusDataProvider';
import { Button } from '@/components/ui/button';

export function AdminMatrixView() {
  const { complaints, staffDirectory } = useCampusData();

  const departmentMatrix = useMemo(
    () => computeDepartmentMatrix(complaints),
    [complaints]
  );
  const staffWorkload = useMemo(
    () => computeStaffWorkloadMatrix(complaints, staffDirectory),
    [complaints, staffDirectory]
  );
  const accessMatrix = useMemo(() => getRoleAccessMatrix(), []);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">
          Campus Administration
        </p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Operational Matrices &amp; Access Audit
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Monitor resolution performance across campus service departments
          and audit multi-role isolation boundaries.
        </p>
        <div>
          <Button asChild variant="outline" size="sm">
            <Link href="/team">
              Manage team &amp; access
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* 1. Department SLA & Resolution Matrix */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-base font-semibold text-foreground">
            Department &amp; Category Resolution Matrix
          </h2>
          <p className="text-xs text-muted-foreground">
            Live backlog, active repairs, high-priority open count, and
            completion rate
          </p>
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                <th className="px-5 py-3">Category &amp; Department</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Pending</th>
                <th className="px-4 py-3 text-right">In Progress + Verify + Reopened</th>
                <th className="px-4 py-3 text-right">Resolved</th>
                <th className="px-4 py-3 text-right">High Open</th>
                <th className="px-5 py-3 text-right">Resolution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {departmentMatrix.map((row) => (
                <tr key={row.category}>
                  <td className="px-5 py-3.5">
                    <Link
                      href={`/manage?category=${encodeURIComponent(row.category)}`}
                      className="font-medium text-foreground hover:text-brand hover:underline"
                    >
                      {row.category}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {row.department}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-tabular text-foreground">
                    {row.total}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-tabular text-warning">
                    {row.pending}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-tabular text-info">
                    {row.inProgress}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-tabular text-success">
                    {row.resolved}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-tabular text-danger">
                      <Link
                        href={`/manage?category=${encodeURIComponent(row.category)}&priority=High`}
                        className="hover:text-brand hover:underline"
                      >
                        {row.highPriorityOpen}
                      </Link>
                    </td>
                  <td className="px-5 py-3.5 text-right font-mono-tabular font-semibold text-foreground">
                    {row.resolutionRate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Department Cards */}
        <div className="divide-y divide-border md:hidden">
          {departmentMatrix.map((row) => (
            <div key={row.category} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{row.category}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {row.department}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-surface-muted px-2.5 py-0.5 font-mono-tabular text-xs font-semibold text-foreground">
                  {row.resolutionRate}%
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 rounded-xl bg-surface-muted/50 p-2.5 text-center font-mono-tabular text-xs">
                <div>
                  <p className="text-[10px] text-muted-foreground">Total</p>
                  <p className="font-semibold text-foreground">{row.total}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">Pend</p>
                  <p className="font-semibold text-warning">{row.pending}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">Active</p>
                  <p className="font-semibold text-info">{row.inProgress}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">Done</p>
                  <p className="font-semibold text-success">{row.resolved}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">High</p>
                  <p className="font-semibold text-danger">
                    {row.highPriorityOpen}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Technician Workload & Staff Provisioning */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-base font-semibold text-foreground">
            Maintenance Staff Workload &amp; Directory
          </h2>
          <p className="text-xs text-muted-foreground">
            Active ticket distribution across technicians. Add technicians and
            manage roles from Team &amp; Access.
          </p>
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                <th className="px-5 py-3">Staff Member</th>
                <th className="px-4 py-3 text-right">Assigned</th>
                <th className="px-4 py-3 text-right">Pending</th>
                <th className="px-4 py-3 text-right">In Progress + Verify + Reopened</th>
                <th className="px-4 py-3 text-right">Resolved</th>
                <th className="px-5 py-3 text-right">Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {staffWorkload.map((member) => (
                <tr key={member.staffUid}>
                  <td className="px-5 py-3.5">
                    <Link
                      href={`/manage?search=${encodeURIComponent(member.staffName)}`}
                      className="font-medium text-foreground hover:text-brand hover:underline"
                    >
                      {member.staffName}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {member.department}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-tabular text-foreground">
                    {member.assignedTotal}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-tabular text-warning">
                    {member.pending}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-tabular text-info">
                    {member.inProgress}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-tabular text-success">
                    {member.resolved}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono-tabular font-semibold text-foreground">
                    {member.completionRate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Staff Workload Cards */}
        <div className="divide-y divide-border md:hidden">
          {staffWorkload.map((member) => (
            <div key={member.staffUid} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">
                    {member.staffName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {member.department}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-surface-muted px-2.5 py-0.5 font-mono-tabular text-xs font-semibold text-foreground">
                  {member.completionRate}%
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-surface-muted/50 p-2.5 text-center font-mono-tabular text-xs">
                <div>
                  <p className="text-[10px] text-muted-foreground">Assigned</p>
                  <p className="font-semibold text-foreground">
                    {member.assignedTotal}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">Pending</p>
                  <p className="font-semibold text-warning">{member.pending}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">Active</p>
                  <p className="font-semibold text-info">{member.inProgress}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">Resolved</p>
                  <p className="font-semibold text-success">
                    {member.resolved}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

      </section>

      {/* 3. Multi-Role Isolation Matrix */}
      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-base font-semibold text-foreground">
            Multi-Role Access &amp; Data Isolation Matrix
          </h2>
          <p className="text-xs text-muted-foreground">
            Enforced across navigation routes, API handlers, and PostgreSQL
            queries
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                <th className="px-5 py-3">Capability &amp; Boundary</th>
                <th className="px-4 py-3 text-center">Student</th>
                <th className="px-4 py-3 text-center">Staff</th>
                <th className="px-5 py-3 text-center">Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {accessMatrix.map((row) => (
                <tr key={row.capability}>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-foreground">
                      {row.capability}
                    </p>
                    <p className="text-xs text-muted-foreground">{row.scope}</p>
                  </td>
                  {(['student', 'staff', 'admin'] as const).map((roleKey) => (
                    <td key={roleKey} className="px-4 py-3.5 text-center">
                      {row[roleKey] ? (
                        <span className="inline-flex items-center justify-center text-success">
                          <Check className="h-4 w-4" aria-label="Allowed" />
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center text-muted-foreground/60">
                          <Minus className="h-4 w-4" aria-label="Restricted" />
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
