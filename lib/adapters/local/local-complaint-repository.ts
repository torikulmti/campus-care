import {
  CAMPUS_CATEGORIES,
  generateReferenceCode,
} from '../../domain/complaints';
import { scopeComplaintsForUser } from '../../domain/rbac';
import {
  assignComplaintStaffSchema,
  createComplaintSchema,
  provisionStaffSchema,
  updateComplaintStatusSchema,
  verifyComplaintSchema,
} from '../../domain/schemas';
import type {
  CategoryDefinition,
  Complaint,
  ComplaintStatus,
  ComplaintUpdate,
  StaffDirectoryMember,
  UserProfile,
} from '../../domain/types';
import type {
  AssignComplaintInput,
  ComplaintRepository,
  CreateComplaintInput,
  ProvisionStaffInput,
  UpdateComplaintStatusInput,
  VerifyComplaintInput,
} from '../../ports/contracts';
import {
  loadLocalComplaints,
  loadLocalStaffDirectory,
  loadLocalUpdates,
  saveLocalComplaints,
  saveLocalStaffDirectory,
  saveLocalUpdates,
} from './storage';

export function createLocalComplaintRepository(): ComplaintRepository {
  const subscribers = new Set<() => void>();

  const notifyAll = () => {
    for (const cb of subscribers) {
      cb();
    }
  };

  return {
    providerId: 'local',

    async listCategories(): Promise<CategoryDefinition[]> {
      return [...CAMPUS_CATEGORIES];
    },

    async listStaffDirectory(
      actor: UserProfile
    ): Promise<StaffDirectoryMember[]> {
      if (actor.role !== 'admin') {
        return [];
      }
      return loadLocalStaffDirectory();
    },

    async provisionStaffMember(
      input: ProvisionStaffInput,
      actor: UserProfile
    ): Promise<StaffDirectoryMember> {
      if (actor.role !== 'admin') {
        throw new Error('Only Campus Administrators can add maintenance staff.');
      }
      const parsed = provisionStaffSchema.parse(input);
      const email = parsed.email.toLowerCase();
      const directory = loadLocalStaffDirectory();
      const existingIdx = directory.findIndex(
        (m) => m.email.toLowerCase() === email
      );

      const member: StaffDirectoryMember = {
        uid:
          existingIdx >= 0
            ? directory[existingIdx].uid
            : `demo-staff-${Date.now().toString(36)}`,
        name: parsed.name,
        email,
        department: parsed.department,
        specialty: parsed.specialty,
      };

      const next =
        existingIdx >= 0
          ? directory.map((item, idx) => (idx === existingIdx ? member : item))
          : [...directory, member];

      saveLocalStaffDirectory(next);
      return member;
    },

    subscribeComplaints(user, onData) {
      const push = () => {
        const scoped = scopeComplaintsForUser(loadLocalComplaints(), user);
        onData(scoped);
      };

      subscribers.add(push);
      push();

      return () => {
        subscribers.delete(push);
      };
    },

    async createComplaint(
      input: CreateComplaintInput,
      actor: UserProfile
    ): Promise<Complaint> {
      if (actor.role !== 'student') {
        throw new Error(
          'Only student accounts can submit new campus complaints.'
        );
      }

      const parsed = createComplaintSchema.parse(input);
      const now = new Date().toISOString();
      const id = `cmp-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;

      const complaint: Complaint = {
        id,
        referenceCode: generateReferenceCode(new Date()),
        userId: actor.uid,
        userName: actor.name,
        userEmail: actor.email,
        userStudentId: actor.studentId,
        title: parsed.title,
        description: parsed.description,
        category: parsed.category,
        location: parsed.location,
        priority: parsed.priority,
        status: 'Pending',
        reopenedCount: 0,
        attachments: parsed.attachments?.length ? parsed.attachments : undefined,
        createdAt: now,
        updatedAt: now,
      };

      const existing = loadLocalComplaints();
      saveLocalComplaints([complaint, ...existing]);

      const updates = loadLocalUpdates();
      updates[id] = [
        {
          id: `upd-${Date.now().toString(36)}`,
          complaintId: id,
          status: 'Pending',
          comment: `Complaint logged by ${actor.name} and queued for campus triage.`,
          isInternal: false,
          updatedByUid: actor.uid,
          updatedByName: actor.name,
          updatedByRole: 'student',
          createdAt: now,
        },
      ];
      saveLocalUpdates(updates);
      notifyAll();

      return complaint;
    },

    async updateComplaintStatus(
      input: UpdateComplaintStatusInput,
      actor: UserProfile
    ): Promise<ComplaintUpdate> {
      const parsed = updateComplaintStatusSchema.parse(input);
      const isInternal = Boolean(parsed.isInternal);

      if (
        isInternal &&
        (parsed.status === 'Awaiting Verification' ||
          parsed.status === 'Resolved')
      ) {
        throw new Error(
          'Resolution notes must be visible to the student so they can verify the repair.'
        );
      }

      const complaints = loadLocalComplaints();
      const idx = complaints.findIndex((item) => item.id === parsed.complaintId);
      if (idx === -1) {
        throw new Error('Complaint record not found.');
      }

      const target = complaints[idx];

      if (actor.role === 'student') {
        throw new Error('Students cannot modify complaint status directly.');
      }
      if (actor.role === 'staff') {
        if (target.assignedStaffUid !== actor.uid) {
          throw new Error(
            'You can only update complaints assigned directly to you.'
          );
        }
        if (target.status === 'Resolved') {
          throw new Error(
            'Resolved tickets are locked. Contact a Campus Administrator to reopen.'
          );
        }
        if (parsed.status === 'Resolved') {
          throw new Error(
            'Mark the repair as "Awaiting Verification" so the student can confirm resolution.'
          );
        }
      }

      const now = new Date().toISOString();
      const updatedComplaint: Complaint = {
        ...target,
        status: parsed.status,
        priority:
          actor.role === 'admin' && parsed.priority
            ? parsed.priority
            : target.priority,
        assignedStaffUid:
          actor.role === 'admin' && parsed.assignedStaffUid !== undefined
            ? parsed.assignedStaffUid || undefined
            : target.assignedStaffUid,
        assignedStaffName:
          actor.role === 'admin' && parsed.assignedStaffName !== undefined
            ? parsed.assignedStaffName || undefined
            : target.assignedStaffName,
        resolvedAt:
          parsed.status === 'Resolved'
            ? target.resolvedAt ?? now
            : parsed.status === 'Reopened' || parsed.status === 'In Progress'
              ? undefined
              : target.resolvedAt,
        updatedAt: now,
      };

      const nextList = [...complaints];
      nextList[idx] = updatedComplaint;
      saveLocalComplaints(nextList);

      const updateEntry: ComplaintUpdate = {
        id: `upd-${Date.now().toString(36)}`,
        complaintId: parsed.complaintId,
        status: parsed.status,
        comment: parsed.comment,
        isInternal,
        updatedByUid: actor.uid,
        updatedByName: actor.name,
        updatedByRole: actor.role,
        createdAt: now,
      };

      const updates = loadLocalUpdates();
      updates[parsed.complaintId] = [
        ...(updates[parsed.complaintId] ?? []),
        updateEntry,
      ];
      saveLocalUpdates(updates);
      notifyAll();

      return updateEntry;
    },

    async assignComplaintStaff(
      input: AssignComplaintInput,
      actor: UserProfile
    ): Promise<ComplaintUpdate> {
      if (actor.role !== 'admin') {
        throw new Error(
          'Only Campus Administrators can assign maintenance staff.'
        );
      }

      const parsed = assignComplaintStaffSchema.parse(input);
      const complaints = loadLocalComplaints();
      const idx = complaints.findIndex((item) => item.id === parsed.complaintId);
      if (idx === -1) {
        throw new Error('Complaint record not found.');
      }

      const target = complaints[idx];
      const now = new Date().toISOString();
      const nextStatus: ComplaintStatus =
        target.status === 'Pending' || target.status === 'Reopened'
          ? 'In Progress'
          : target.status;

      const updated: Complaint = {
        ...target,
        status: nextStatus,
        assignedStaffUid: parsed.assignedStaffUid,
        assignedStaffName: parsed.assignedStaffName,
        updatedAt: now,
      };

      const nextList = [...complaints];
      nextList[idx] = updated;
      saveLocalComplaints(nextList);

      const updateEntry: ComplaintUpdate = {
        id: `upd-${Date.now().toString(36)}`,
        complaintId: parsed.complaintId,
        status: nextStatus,
        comment: parsed.comment,
        isInternal: Boolean(parsed.isInternal),
        updatedByUid: actor.uid,
        updatedByName: actor.name,
        updatedByRole: 'admin',
        createdAt: now,
      };

      const updates = loadLocalUpdates();
      updates[parsed.complaintId] = [
        ...(updates[parsed.complaintId] ?? []),
        updateEntry,
      ];
      saveLocalUpdates(updates);
      notifyAll();

      return updateEntry;
    },

    async verifyComplaintResolution(
      input: VerifyComplaintInput,
      actor: UserProfile
    ): Promise<ComplaintUpdate> {
      if (actor.role !== 'student') {
        throw new Error(
          'Only the submitting student can confirm or reopen resolution.'
        );
      }
      const parsed = verifyComplaintSchema.parse(input);
      const complaints = loadLocalComplaints();
      const idx = complaints.findIndex((item) => item.id === parsed.complaintId);
      if (idx === -1) {
        throw new Error('Complaint record not found.');
      }

      const target = complaints[idx];
      if (target.userId !== actor.uid) {
        throw new Error('You can only verify your own submitted complaints.');
      }
      if (target.status !== 'Awaiting Verification') {
        throw new Error(
          'This complaint is not currently awaiting your verification.'
        );
      }

      const now = new Date().toISOString();
      const isConfirm = parsed.action === 'confirm';
      const nextStatus: ComplaintStatus = isConfirm ? 'Resolved' : 'Reopened';
      const comment =
        parsed.comment?.trim() ||
        (isConfirm
          ? `${actor.name} confirmed that the issue has been resolved.`
          : `${actor.name} reopened this complaint because the issue persists.`);

      const updated: Complaint = {
        ...target,
        status: nextStatus,
        reopenedCount: isConfirm
          ? target.reopenedCount ?? 0
          : (target.reopenedCount ?? 0) + 1,
        resolvedAt: isConfirm ? now : undefined,
        updatedAt: now,
      };

      const nextList = [...complaints];
      nextList[idx] = updated;
      saveLocalComplaints(nextList);

      const updateEntry: ComplaintUpdate = {
        id: `upd-${Date.now().toString(36)}`,
        complaintId: parsed.complaintId,
        status: nextStatus,
        comment,
        isInternal: false,
        updatedByUid: actor.uid,
        updatedByName: actor.name,
        updatedByRole: 'student',
        createdAt: now,
      };

      const updates = loadLocalUpdates();
      updates[parsed.complaintId] = [
        ...(updates[parsed.complaintId] ?? []),
        updateEntry,
      ];
      saveLocalUpdates(updates);
      notifyAll();

      return updateEntry;
    },

    async listComplaintUpdates(
      complaintId: string,
      actor?: UserProfile
    ): Promise<ComplaintUpdate[]> {
      const updates = loadLocalUpdates();
      const entries = [...(updates[complaintId] ?? [])];
      const filtered =
        actor?.role === 'student'
          ? entries.filter((entry) => !entry.isInternal)
          : entries;

      return filtered.sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    },
  };
}
