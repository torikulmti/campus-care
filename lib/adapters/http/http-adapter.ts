import { CAMPUS_CATEGORIES } from '../../domain/complaints';
import {
  assignComplaintStaffSchema,
  createComplaintSchema,
  provisionStaffSchema,
  updateComplaintStatusSchema,
  updateProfileSchema,
  verifyComplaintSchema,
} from '../../domain/schemas';
import type {
  CategoryDefinition,
  Complaint,
  ComplaintUpdate,
  NotificationLogEntry,
  StaffDirectoryMember,
  UserProfile,
} from '../../domain/types';
import type { AdminCleanupScope } from '../../domain/constants';
import type {
  AdminCleanupResult,
  AdminManagementPort,
  AdminSeedResult,
  AdminUserRecord,
  AssignComplaintInput,
  AuthPort,
  CampusBackendPlugin,
  ComplaintRepository,
  CreateComplaintInput,
  ProvisionStaffInput,
  UpdateComplaintStatusInput,
  UpdateProfileInput,
  VerifyComplaintInput,
} from '../../ports/contracts';
import {
  getCurrentFirebaseIdToken,
  getFirebaseLinkedProviders,
  linkEmailPassword,
  linkGoogleAccount,
  registerFirebaseStudent,
  sendFirebasePasswordReset,
  signInFirebaseWithCredentials,
  signInFirebaseWithGoogle,
  signOutFirebase,
  subscribeFirebaseIdToken,
} from '../firebase/firebase-auth-adapter';

class HttpSessionStore {
  private user: UserProfile | null = null;
  private listeners = new Set<(user: UserProfile | null) => void>();

  setUser(user: UserProfile | null) {
    this.user = user;
    for (const listener of this.listeners) {
      listener(user);
    }
  }

  getUser(): UserProfile | null {
    return this.user;
  }

  subscribe(callback: (user: UserProfile | null) => void) {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }
}

async function apiRequest<T>(
  baseUrl: string,
  path: string,
  init?: RequestInit & { bearerToken?: string | null }
): Promise<T> {
  const normalizedBase = baseUrl.replace(/\/$/, '');
  const token =
    init?.bearerToken !== undefined
      ? init.bearerToken
      : await getCurrentFirebaseIdToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${normalizedBase}${path}`, {
    ...init,
    headers: {
      ...headers,
      ...(init?.headers as Record<string, string> | undefined),
    },
  });

  if (!response.ok) {
    const raw = await response.text().catch(() => response.statusText);
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      throw new Error(parsed.error || `API request failed (${response.status})`);
    } catch (parseErr) {
      if (parseErr instanceof SyntaxError) {
        throw new Error(raw || `API request failed (${response.status})`);
      }
      throw parseErr;
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export function createHttpBackendPlugin(baseUrl: string): CampusBackendPlugin {
  const session = new HttpSessionStore();
  const refreshSubscribers = new Set<() => void>();

  const notifyComplaintSubscribers = () => {
    for (const cb of refreshSubscribers) {
      cb();
    }
  };

  const syncSessionWithServer = async (extra?: {
    name?: string;
    studentId?: string;
    department?: string;
    token?: string;
  }): Promise<UserProfile> => {
    const token = extra?.token ?? (await getCurrentFirebaseIdToken(true));
    if (!token) {
      throw new Error('Authentication session is unavailable.');
    }

    const result = await apiRequest<{ user: UserProfile }>(
      baseUrl,
      '/api/auth/session',
      {
        method: 'POST',
        bearerToken: token,
        body: JSON.stringify({
          name: extra?.name,
          studentId: extra?.studentId,
          department: extra?.department,
        }),
      }
    );
    session.setUser(result.user);
    return result.user;
  };

  const auth: AuthPort = {
    providerId: 'http',

    subscribeAuth(callback) {
      const unsubStore = session.subscribe(callback);
      let active = true;

      const unsubFirebase = subscribeFirebaseIdToken((fbUser) => {
        if (!active) return;
        if (!fbUser) {
          session.setUser(null);
          return;
        }

        fbUser
          .getIdToken()
          .then((token) => syncSessionWithServer({ token }))
          .catch((err) => {
            console.error('Session sync failed:', err);
            if (active) session.setUser(null);
          });
      });

      return () => {
        active = false;
        unsubStore();
        unsubFirebase();
      };
    },

    async signInWithGoogle() {
      const fbUser = await signInFirebaseWithGoogle();
      const token = await fbUser.getIdToken(true);
      return syncSessionWithServer({ token });
    },

    async signInWithCredentials(input) {
      const fbUser = await signInFirebaseWithCredentials(input);
      const token = await fbUser.getIdToken(true);
      return syncSessionWithServer({ token });
    },

    async registerStudent(input) {
      const { fbUser, parsed } = await registerFirebaseStudent(input);
      const token = await fbUser.getIdToken(true);
      return syncSessionWithServer({
        token,
        name: parsed.name,
        studentId: parsed.studentId,
        department: parsed.department,
      });
    },

    async sendPasswordReset(email: string) {
      await sendFirebasePasswordReset(email);
    },

    async signOut() {
      await signOutFirebase();
      session.setUser(null);
    },

    getLinkedProviders() {
      return getFirebaseLinkedProviders();
    },

    async linkGoogleAccount() {
      await linkGoogleAccount();
    },

    async linkEmailPassword(password: string) {
      await linkEmailPassword(password);
    },

    async updateProfile(user: UserProfile, input: UpdateProfileInput) {
      const parsed = updateProfileSchema.parse(input);
      const updated = await apiRequest<UserProfile>(
        baseUrl,
        `/api/users/${encodeURIComponent(user.uid)}`,
        {
          method: 'PATCH',
          body: JSON.stringify(parsed),
        }
      );
      session.setUser(updated);
      return updated;
    },
  };

  const complaints: ComplaintRepository = {
    providerId: 'http',

    async listCategories(): Promise<CategoryDefinition[]> {
      try {
        return await apiRequest<CategoryDefinition[]>(
          baseUrl,
          '/api/categories'
        );
      } catch {
        return [...CAMPUS_CATEGORIES];
      }
    },

    async listStaffDirectory(
      actor: UserProfile
    ): Promise<StaffDirectoryMember[]> {
      if (actor.role !== 'admin') return [];
      return apiRequest<StaffDirectoryMember[]>(baseUrl, '/api/staff');
    },

    async provisionStaffMember(
      input: ProvisionStaffInput,
      actor: UserProfile
    ): Promise<StaffDirectoryMember> {
      if (actor.role !== 'admin') {
        throw new Error('Only Campus Administrators can add staff.');
      }
      const parsed = provisionStaffSchema.parse(input);
      return apiRequest<StaffDirectoryMember>(baseUrl, '/api/staff', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
    },

    subscribeComplaints(_user, onData, onError) {
      let active = true;
      const poll = async () => {
        try {
          const data = await apiRequest<Complaint[]>(
            baseUrl,
            '/api/complaints'
          );
          if (active) onData(data);
        } catch (error) {
          if (active) {
            onError(error instanceof Error ? error : new Error(String(error)));
          }
        }
      };

      const triggerRefresh = () => {
        void poll();
      };
      refreshSubscribers.add(triggerRefresh);
      void poll();

      const timer = setInterval(() => void poll(), 15_000);
      return () => {
        active = false;
        refreshSubscribers.delete(triggerRefresh);
        clearInterval(timer);
      };
    },

    async listComplaintUpdates(complaintId: string): Promise<ComplaintUpdate[]> {
      return apiRequest<ComplaintUpdate[]>(
        baseUrl,
        `/api/complaints/${encodeURIComponent(complaintId)}/updates`
      );
    },

    async listComplaintNotificationLogs(
      complaintId: string
    ): Promise<NotificationLogEntry[]> {
      return apiRequest<NotificationLogEntry[]>(
        baseUrl,
        `/api/complaints/${encodeURIComponent(complaintId)}/notifications`
      );
    },

    async createComplaint(input: CreateComplaintInput): Promise<Complaint> {
      const parsed = createComplaintSchema.parse(input);
      const created = await apiRequest<Complaint>(baseUrl, '/api/complaints', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      notifyComplaintSubscribers();
      return created;
    },

    async updateComplaintStatus(
      input: UpdateComplaintStatusInput
    ): Promise<ComplaintUpdate> {
      const parsed = updateComplaintStatusSchema.parse(input);
      const entry = await apiRequest<ComplaintUpdate>(
        baseUrl,
        `/api/complaints/${encodeURIComponent(parsed.complaintId)}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify(parsed),
        }
      );
      notifyComplaintSubscribers();
      return entry;
    },

    async assignComplaintStaff(
      input: AssignComplaintInput
    ): Promise<ComplaintUpdate> {
      const parsed = assignComplaintStaffSchema.parse(input);
      const entry = await apiRequest<ComplaintUpdate>(
        baseUrl,
        `/api/complaints/${encodeURIComponent(parsed.complaintId)}/assign`,
        {
          method: 'PATCH',
          body: JSON.stringify(parsed),
        }
      );
      notifyComplaintSubscribers();
      return entry;
    },

    async verifyComplaintResolution(
      input: VerifyComplaintInput
    ): Promise<ComplaintUpdate> {
      const parsed = verifyComplaintSchema.parse(input);
      const entry = await apiRequest<ComplaintUpdate>(
        baseUrl,
        `/api/complaints/${encodeURIComponent(parsed.complaintId)}/verify`,
        {
          method: 'POST',
          body: JSON.stringify(parsed),
        }
      );
      notifyComplaintSubscribers();
      return entry;
    },
  };

  const admin: AdminManagementPort = {
    async listUsers() {
      const result = await apiRequest<{ users: AdminUserRecord[] }>(
        baseUrl,
        '/api/admin/users'
      );
      return result.users;
    },
    async updateUserRole(uid, role) {
      return apiRequest<AdminUserRecord>(
        baseUrl,
        `/api/admin/users/${encodeURIComponent(uid)}`,
        { method: 'PATCH', body: JSON.stringify({ role }) }
      );
    },
    async setUserActive(uid, isActive) {
      return apiRequest<AdminUserRecord>(
        baseUrl,
        `/api/admin/users/${encodeURIComponent(uid)}`,
        { method: 'PATCH', body: JSON.stringify({ isActive }) }
      );
    },
    async resendStaffInvite(uid) {
      await apiRequest(
        baseUrl,
        `/api/admin/users/${encodeURIComponent(uid)}/resend-invite`,
        { method: 'POST' }
      );
    },
    async deleteUser(uid) {
      await apiRequest(
        baseUrl,
        `/api/admin/users/${encodeURIComponent(uid)}`,
        { method: 'DELETE' }
      );
    },
    async runCleanup(scope: AdminCleanupScope) {
      return apiRequest<AdminCleanupResult>(baseUrl, '/api/admin/cleanup', {
        method: 'POST',
        body: JSON.stringify({ scope }),
      });
    },
    async seedDemoData() {
      return apiRequest<AdminSeedResult>(baseUrl, '/api/admin/seed', {
        method: 'POST',
      });
    },
  };

  return {
    id: 'http',
    label: 'PostgreSQL + Firebase Auth Service',
    auth,
    complaints,
    admin,
  };
}
