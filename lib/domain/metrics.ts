import {
  CAMPUS_CATEGORIES,
  CATEGORY_COLORS,
} from './categories';
import type {
  CategoryBreakdownItem,
  Complaint,
  ComplaintCategory,
  DashboardMetrics,
  DepartmentMetricItem,
  StaffDirectoryMember,
  StaffWorkloadItem,
} from './types';

export function computeDashboardMetrics(
  complaints: Complaint[]
): DashboardMetrics {
  const total = complaints.length;
  let pending = 0;
  let inProgress = 0;
  let awaitingVerification = 0;
  let reopened = 0;
  let resolved = 0;
  let unassignedCount = 0;

  for (const item of complaints) {
    if (item.status === 'Pending') pending += 1;
    else if (item.status === 'In Progress') inProgress += 1;
    else if (item.status === 'Awaiting Verification') awaitingVerification += 1;
    else if (item.status === 'Reopened') reopened += 1;
    else if (item.status === 'Resolved') resolved += 1;

    if (!item.assignedStaffUid && item.status !== 'Resolved') {
      unassignedCount += 1;
    }
  }

  const resolutionRate = total === 0 ? 0 : Math.round((resolved / total) * 100);

  return {
    total,
    pending,
    inProgress,
    awaitingVerification,
    reopened,
    resolved,
    resolutionRate,
    unassignedCount,
  };
}

export function computeCategoryBreakdown(
  complaints: Complaint[]
): CategoryBreakdownItem[] {
  const counts = new Map<ComplaintCategory, number>();
  for (const cat of CAMPUS_CATEGORIES) {
    counts.set(cat.id, 0);
  }
  for (const item of complaints) {
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  }

  const total = complaints.length;
  return CAMPUS_CATEGORIES.map((cat) => {
    const count = counts.get(cat.id) ?? 0;
    const percentage = total === 0 ? 0 : Math.round((count / total) * 100);
    return {
      category: cat.id,
      count,
      percentage,
      color: CATEGORY_COLORS[cat.id],
    };
  })
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count);
}

export function computeDepartmentMatrix(
  complaints: Complaint[]
): DepartmentMetricItem[] {
  return CAMPUS_CATEGORIES.map((cat) => {
    const items = complaints.filter((c) => c.category === cat.id);
    const total = items.length;
    const pending = items.filter((c) => c.status === 'Pending').length;
    const inProgress = items.filter(
      (c) =>
        c.status === 'In Progress' ||
        c.status === 'Awaiting Verification' ||
        c.status === 'Reopened'
    ).length;
    const resolved = items.filter((c) => c.status === 'Resolved').length;
    const highPriorityOpen = items.filter(
      (c) => c.priority === 'High' && c.status !== 'Resolved'
    ).length;
    const resolutionRate =
      total === 0 ? 0 : Math.round((resolved / total) * 100);

    return {
      category: cat.id,
      department: cat.department,
      total,
      pending,
      inProgress,
      resolved,
      highPriorityOpen,
      resolutionRate,
    };
  }).sort((a, b) => b.total - a.total);
}

export function computeStaffWorkloadMatrix(
  complaints: Complaint[],
  staffDirectory: StaffDirectoryMember[]
): StaffWorkloadItem[] {
  return staffDirectory
    .map((member) => {
      const assigned = complaints.filter(
        (c) => c.assignedStaffUid === member.uid
      );
      const assignedTotal = assigned.length;
      const pending = assigned.filter((c) => c.status === 'Pending').length;
      const inProgress = assigned.filter(
        (c) =>
          c.status === 'In Progress' ||
          c.status === 'Awaiting Verification' ||
          c.status === 'Reopened'
      ).length;
      const resolved = assigned.filter((c) => c.status === 'Resolved').length;
      const completionRate =
        assignedTotal === 0 ? 0 : Math.round((resolved / assignedTotal) * 100);

      return {
        staffUid: member.uid,
        staffName: member.name,
        department: member.department,
        assignedTotal,
        pending,
        inProgress,
        resolved,
        completionRate,
      };
    })
    .sort((a, b) => b.assignedTotal - a.assignedTotal);
}
