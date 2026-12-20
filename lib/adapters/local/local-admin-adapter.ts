import {
  DEMO_ADMIN_USER,
  DEMO_STAFF_USER,
  DEMO_STUDENT_USER,
} from '../../domain/seed-data';
import type { UserProfile } from '../../domain/types';
import type {
  AdminManagementPort,
  AdminUserRecord,
} from '../../ports/contracts';
import {
  loadLocalStaffDirectory,
  loadRegisteredDemoAccounts,
  saveRegisteredDemoAccounts,
} from './storage';

function toRecord(
  profile: UserProfile,
  overrides: Partial<AdminUserRecord> = {}
): AdminUserRecord {
  return {
    uid: profile.uid,
    name: profile.name,
    email: profile.email,
    role: profile.role,
    department: profile.department,
    studentId: profile.studentId,
    isActive: true,
    pendingActivation: false,
    isBootstrapAdmin: false,
    createdAt: profile.createdAt,
    ...overrides,
  };
}

export function createLocalAdminAdapter(): AdminManagementPort {
  return {
    async listUsers() {
      const byUid = new Map<string, AdminUserRecord>();
      for (const profile of [
        DEMO_STUDENT_USER,
        DEMO_STAFF_USER,
        DEMO_ADMIN_USER,
      ]) {
        byUid.set(profile.uid, toRecord(profile, { isDemoSeed: true }));
      }
      for (const member of loadLocalStaffDirectory()) {
        if (byUid.has(member.uid)) continue;
        byUid.set(
          member.uid,
          toRecord(
            {
              uid: member.uid,
              name: member.name,
              email: member.email,
              role: 'staff',
              department: member.department,
              specialty: member.specialty,
              createdAt: DEMO_STAFF_USER.createdAt,
            },
            { pendingActivation: true, isDemoSeed: true }
          )
        );
      }
      for (const account of loadRegisteredDemoAccounts()) {
        byUid.set(account.profile.uid, toRecord(account.profile));
      }
      return [...byUid.values()];
    },

    async updateUserRole(uid, role) {
      const accounts = loadRegisteredDemoAccounts();
      const idx = accounts.findIndex((acc) => acc.profile.uid === uid);
      if (idx < 0) {
        throw new Error(
          'Demo seed and directory accounts keep fixed roles. Register a local account to change its role in demo mode.'
        );
      }
      const updatedProfile = { ...accounts[idx].profile, role };
      const next = [...accounts];
      next[idx] = { ...next[idx], profile: updatedProfile };
      saveRegisteredDemoAccounts(next);
      return toRecord(updatedProfile);
    },

    async setUserActive() {
      throw new Error(
        'Staff deactivation is available in the live backend, not in demo mode.'
      );
    },

    async resendStaffInvite() {
      throw new Error(
        'Invitation emails are sent by the live backend, not in demo mode.'
      );
    },

    async deleteUser() {
      throw new Error(
        'Account deletion is available in the live backend, not in demo mode.'
      );
    },

    async runCleanup() {
      throw new Error(
        'Data cleanup is available in the live backend, not in demo mode.'
      );
    },

    async seedDemoData() {
      throw new Error(
        'Demo seeding is available in the live backend, not in demo mode.'
      );
    },
  };
}
