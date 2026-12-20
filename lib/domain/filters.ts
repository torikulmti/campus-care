import type {
  Complaint,
  ComplaintFilterOptions,
  ComplaintPriority,
} from './types';

const PRIORITY_WEIGHT: Record<ComplaintPriority, number> = {
  High: 3,
  Medium: 2,
  Low: 1,
};

export function filterAndSortComplaints(
  complaints: Complaint[],
  options: ComplaintFilterOptions
): Complaint[] {
  const search = (options.search ?? '').trim().toLowerCase();
  const category = options.category ?? 'All';
  const status = options.status ?? 'All';
  const priority = options.priority ?? 'All';
  const assignment = options.assignment ?? 'All';
  const sortBy = options.sortBy ?? 'newest';

  const filtered = complaints.filter((item) => {
    if (category !== 'All' && item.category !== category) return false;
    if (status !== 'All' && item.status !== status) return false;
    if (priority !== 'All' && item.priority !== priority) return false;

    if (assignment === 'Assigned' && !item.assignedStaffUid) return false;
    if (assignment === 'Unassigned' && Boolean(item.assignedStaffUid)) {
      return false;
    }

    if (search) {
      const haystack = [
        item.referenceCode,
        item.title,
        item.description,
        item.location,
        item.category,
        item.userName,
        item.userStudentId ?? '',
        item.assignedStaffName ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(search)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === 'oldest') {
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    }
    if (sortBy === 'priority') {
      const diff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      if (diff !== 0) return diff;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function extractRecentActivity(
  complaints: Complaint[],
  limit = 6
): Array<{
  id: string;
  referenceCode: string;
  title: string;
  status: Complaint['status'];
  category: Complaint['category'];
  location: string;
  assignedStaffName?: string;
  updatedAt: string;
}> {
  return [...complaints]
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )
    .slice(0, limit)
    .map((c) => ({
      id: c.id,
      referenceCode: c.referenceCode,
      title: c.title,
      status: c.status,
      category: c.category,
      location: c.location,
      assignedStaffName: c.assignedStaffName,
      updatedAt: c.updatedAt,
    }));
}
