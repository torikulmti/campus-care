'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getClientAppConfig } from '@/config/app.config';
import { CAMPUS_CATEGORIES } from '../domain/complaints';
import { hasPermission, type Permission } from '../domain/rbac';
import type {
  CategoryDefinition,
  Complaint,
  ComplaintUpdate,
  NotificationLogEntry,
  StaffDirectoryMember,
  UserProfile,
  UserRole,
} from '../domain/types';
import type { AdminCleanupScope } from '../domain/constants';
import type {
  AdminCleanupResult,
  AdminSeedResult,
  AdminUserRecord,
  AssignComplaintInput,
  CreateComplaintInput,
  DataProviderId,
  LoginCredentialsInput,
  ProvisionStaffInput,
  RegisterStudentInput,
  UpdateComplaintStatusInput,
  UpdateProfileInput,
  VerifyComplaintInput,
} from '../ports/contracts';
import { getBackendPlugin, getConfiguredCloudProviderId } from './registry';

interface CampusDataContextValue {
  user: UserProfile | null;
  authReady: boolean;
  isCloudAuthenticated: boolean;
  isDemoModeEnabled: boolean;
  activeProviderId: DataProviderId;
  can: (permission: Permission) => boolean;
  categories: CategoryDefinition[];
  staffDirectory: StaffDirectoryMember[];
  complaints: Complaint[];
  loadingComplaints: boolean;
  dataError: string | null;
  signInWithGoogle: () => Promise<UserProfile>;
  signInWithCredentials: (input: LoginCredentialsInput) => Promise<UserProfile>;
  registerStudent: (input: RegisterStudentInput) => Promise<UserProfile>;
  sendPasswordReset: (email: string) => Promise<void>;
  signInDemo: (role: UserRole) => Promise<UserProfile>;
  signOut: () => Promise<void>;
  updateUserProfile: (input: UpdateProfileInput) => Promise<UserProfile>;
  signingOut: boolean;
  getLinkedProviders: () => string[];
  linkGoogleAccount: () => Promise<void>;
  linkEmailPassword: (password: string) => Promise<void>;
  submitComplaint: (input: CreateComplaintInput) => Promise<Complaint>;
  updateComplaintStatus: (
    input: UpdateComplaintStatusInput
  ) => Promise<ComplaintUpdate>;
  assignComplaintStaff: (
    input: AssignComplaintInput
  ) => Promise<ComplaintUpdate>;
  verifyComplaintResolution: (
    input: VerifyComplaintInput
  ) => Promise<ComplaintUpdate>;
  provisionStaffMember: (
    input: ProvisionStaffInput
  ) => Promise<StaffDirectoryMember>;
  listAdminUsers: () => Promise<AdminUserRecord[]>;
  updateAdminUserRole: (
    uid: string,
    role: UserRole
  ) => Promise<AdminUserRecord>;
  setAdminUserActive: (
    uid: string,
    isActive: boolean
  ) => Promise<AdminUserRecord>;
  resendStaffInvite: (uid: string) => Promise<void>;
  deleteAdminUser: (uid: string) => Promise<void>;
  runAdminCleanup: (scope: AdminCleanupScope) => Promise<AdminCleanupResult>;
  seedDemoData: () => Promise<AdminSeedResult>;
  loadComplaintUpdates: (complaintId: string) => Promise<ComplaintUpdate[]>;
  loadComplaintNotificationLogs: (
    complaintId: string
  ) => Promise<NotificationLogEntry[]>;
  retryLoad: () => void;
}

const CampusDataContext = createContext<CampusDataContextValue | null>(null);

export function CampusDataProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const cloudProviderId = getConfiguredCloudProviderId();
  const isDemoModeEnabled = getClientAppConfig().features.enableDemoMode;

  const [signingOut, setSigningOut] = useState(false);
  const [cloudUser, setCloudUser] = useState<UserProfile | null>(null);
  const [demoUser, setDemoUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [subscriptionState, setSubscriptionState] = useState<{
    key: string | null;
    items: Complaint[];
    error: string | null;
  }>({ key: null, items: [], error: null });

  const [categories, setCategories] = useState<CategoryDefinition[]>([
    ...CAMPUS_CATEGORIES,
  ]);
  const [staffDirectory, setStaffDirectory] = useState<StaffDirectoryMember[]>(
    []
  );
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    const cloudPlugin = getBackendPlugin(cloudProviderId);
    const localPlugin = getBackendPlugin('local');

    const unsubCloud = cloudPlugin.auth.subscribeAuth((nextUser) => {
      setCloudUser(nextUser);
      setAuthReady(true);
    });

    const unsubLocal = isDemoModeEnabled
      ? localPlugin.auth.subscribeAuth((nextDemoUser) => {
          setDemoUser(nextDemoUser);
        })
      : () => undefined;

    return () => {
      unsubCloud();
      unsubLocal();
    };
  }, [cloudProviderId, isDemoModeEnabled]);

  const isCloudAuthenticated = cloudUser !== null;
  const activeProviderId: DataProviderId = isCloudAuthenticated
    ? cloudProviderId
    : 'local';
  const activePlugin = useMemo(
    () => getBackendPlugin(activeProviderId),
    [activeProviderId]
  );
  const user = isCloudAuthenticated ? cloudUser : demoUser;
  const activeSubscriptionKey = user
    ? `${activeProviderId}:${user.uid}:${user.role}:${reloadNonce}`
    : null;

  useEffect(() => {
    let active = true;
    activePlugin.complaints
      .listCategories()
      .then((cats) => {
        if (active && cats.length > 0) {
          setCategories(cats);
        }
      })
      .catch(() => {
        if (active) setCategories([...CAMPUS_CATEGORIES]);
      });
    return () => {
      active = false;
    };
  }, [activePlugin]);

  // Load maintenance staff directory strictly for Campus Administrators
  useEffect(() => {
    if (!authReady || !user || user.role !== 'admin') {
      return;
    }
    let active = true;
    activePlugin.complaints
      .listStaffDirectory(user)
      .then((members) => {
        if (active) {
          setStaffDirectory(members);
        }
      })
      .catch(() => {
        if (active) setStaffDirectory([]);
      });
    return () => {
      active = false;
    };
  }, [activePlugin, authReady, user]);

  // Subscribe to role-scoped complaints
  useEffect(() => {
    if (!authReady || !user || !activeSubscriptionKey) return;

    const unsubscribe = activePlugin.complaints.subscribeComplaints(
      user,
      (nextComplaints) => {
        setSubscriptionState({
          key: activeSubscriptionKey,
          items: nextComplaints,
          error: null,
        });
      },
      (error) => {
        setSubscriptionState((prev) =>
          prev.key === activeSubscriptionKey
            ? {
                ...prev,
                error:
                  error.message ||
                  'Unable to load campus complaints right now.',
              }
            : {
                key: activeSubscriptionKey,
                items: [],
                error:
                  error.message ||
                  'Unable to load campus complaints right now.',
              }
        );
      }
    );

    return () => {
      unsubscribe();
    };
  }, [activePlugin, authReady, user, activeSubscriptionKey]);

  const complaints = useMemo(
    () =>
      activeSubscriptionKey && subscriptionState.key === activeSubscriptionKey
        ? subscriptionState.items
        : [],
    [activeSubscriptionKey, subscriptionState]
  );

  const visibleStaffDirectory = useMemo(
    () => (user?.role === 'admin' ? staffDirectory : []),
    [staffDirectory, user?.role]
  );

  const loadingComplaints =
    !authReady ||
    (Boolean(activeSubscriptionKey) &&
      subscriptionState.key !== activeSubscriptionKey);

  const dataError =
    activeSubscriptionKey && subscriptionState.key === activeSubscriptionKey
      ? subscriptionState.error
      : null;

  const can = useCallback(
    (permission: Permission) => hasPermission(user, permission),
    [user]
  );

  const signInWithGoogle = useCallback(async () => {
    const cloudPlugin = getBackendPlugin(cloudProviderId);
    const profile = await cloudPlugin.auth.signInWithGoogle();
    setSigningOut(false);
    setCloudUser(profile);
    return profile;
  }, [cloudProviderId]);

  const signInWithCredentials = useCallback(
    async (input: LoginCredentialsInput) => {
      const cloudPlugin = getBackendPlugin(cloudProviderId);
      const localPlugin = getBackendPlugin('local');
      const tryLocal = async () => {
        if (!localPlugin.auth.signInWithCredentials) return null;
        const profile = await localPlugin.auth.signInWithCredentials(input);
        setSigningOut(false);
        setDemoUser(profile);
        return profile;
      };

      if (cloudPlugin.auth.signInWithCredentials) {
        try {
          const profile = await cloudPlugin.auth.signInWithCredentials(input);
          setSigningOut(false);
          setCloudUser(profile);
          return profile;
        } catch (cloudError) {
          if (isDemoModeEnabled) {
            try {
              const localProfile = await tryLocal();
              if (localProfile) return localProfile;
            } catch {
              throw cloudError;
            }
          }
          throw cloudError;
        }
      }
      if (!isDemoModeEnabled) {
        throw new Error('Email and password sign-in is unavailable.');
      }
      const profile = await tryLocal();
      if (!profile) {
        throw new Error('Email and password sign-in is unavailable.');
      }
      return profile;
    },
    [cloudProviderId, isDemoModeEnabled]
  );

  const registerStudent = useCallback(
    async (input: RegisterStudentInput) => {
      const cloudPlugin = getBackendPlugin(cloudProviderId);
      if (cloudPlugin.auth.registerStudent) {
        const profile = await cloudPlugin.auth.registerStudent(input);
        setSigningOut(false);
        setCloudUser(profile);
        return profile;
      }
      if (!isDemoModeEnabled) {
        throw new Error('Student registration is unavailable.');
      }
      const localPlugin = getBackendPlugin('local');
      if (!localPlugin.auth.registerStudent) {
        throw new Error('Student registration is unavailable.');
      }
      const profile = await localPlugin.auth.registerStudent(input);
      setSigningOut(false);
      setDemoUser(profile);
      return profile;
    },
    [cloudProviderId, isDemoModeEnabled]
  );

  const sendPasswordReset = useCallback(
    async (email: string) => {
      const cloudPlugin = getBackendPlugin(cloudProviderId);
      if (cloudPlugin.auth.sendPasswordReset) {
        await cloudPlugin.auth.sendPasswordReset(email);
        return;
      }
      const localPlugin = getBackendPlugin('local');
      if (localPlugin.auth.sendPasswordReset) {
        await localPlugin.auth.sendPasswordReset(email);
        return;
      }
      throw new Error('Password reset is unavailable on this backend.');
    },
    [cloudProviderId]
  );

  const signInDemo = useCallback(
    async (role: UserRole) => {
      if (!isDemoModeEnabled) {
        throw new Error('Demo sandbox mode is disabled in this environment.');
      }
      if (isCloudAuthenticated) {
        const cloudPlugin = getBackendPlugin(cloudProviderId);
        await cloudPlugin.auth.signOut();
        setCloudUser(null);
      }
      const localPlugin = getBackendPlugin('local');
      if (!localPlugin.auth.signInDemo) {
        throw new Error('Campus role sign-in is unavailable.');
      }
      const profile = await localPlugin.auth.signInDemo(role);
      setSigningOut(false);
      setDemoUser(profile);
      return profile;
    },
    [cloudProviderId, isCloudAuthenticated, isDemoModeEnabled]
  );

  const signOut = useCallback(async () => {
    setSigningOut(true);
    let succeeded = false;
    try {
      if (isCloudAuthenticated) {
        const cloudPlugin = getBackendPlugin(cloudProviderId);
        await cloudPlugin.auth.signOut();
        setCloudUser(null);
      }
      const localPlugin = getBackendPlugin('local');
      await localPlugin.auth.signOut();
      setDemoUser(null);
      succeeded = true;
    } catch (err) {
      setCloudUser(null);
      setDemoUser(null);
      throw err;
    } finally {
      if (!succeeded) {
        setSigningOut(false);
      }
    }
  }, [cloudProviderId, isCloudAuthenticated]);

  const updateUserProfile = useCallback(
    async (input: UpdateProfileInput) => {
      if (!user) {
        throw new Error('Sign in to update your profile.');
      }
      const updated = await activePlugin.auth.updateProfile(user, input);
      if (isCloudAuthenticated) {
        setCloudUser(updated);
      } else {
        setDemoUser(updated);
      }
      return updated;
    },
    [activePlugin, isCloudAuthenticated, user]
  );

  const submitComplaint = useCallback(
    async (input: CreateComplaintInput) => {
      if (!user || user.role !== 'student') {
        throw new Error('Only student accounts can submit complaints.');
      }
      return activePlugin.complaints.createComplaint(input, user);
    },
    [activePlugin, user]
  );

  const updateComplaintStatus = useCallback(
    async (input: UpdateComplaintStatusInput) => {
      if (!user || (user.role !== 'admin' && user.role !== 'staff')) {
        throw new Error(
          'Only campus administrators or assigned staff can update complaint status.'
        );
      }
      return activePlugin.complaints.updateComplaintStatus(input, user);
    },
    [activePlugin, user]
  );

  const assignComplaintStaff = useCallback(
    async (input: AssignComplaintInput) => {
      if (!user || user.role !== 'admin') {
        throw new Error('Only campus administrators can assign staff.');
      }
      return activePlugin.complaints.assignComplaintStaff(input, user);
    },
    [activePlugin, user]
  );

  const verifyComplaintResolution = useCallback(
    async (input: VerifyComplaintInput) => {
      if (!user || user.role !== 'student') {
        throw new Error(
          'Only the submitting student can confirm or reopen resolution.'
        );
      }
      if (!activePlugin.complaints.verifyComplaintResolution) {
        throw new Error(
          'Student resolution verification is unavailable on this backend.'
        );
      }
      return activePlugin.complaints.verifyComplaintResolution(input, user);
    },
    [activePlugin, user]
  );

  const provisionStaffMember = useCallback(
    async (input: ProvisionStaffInput) => {
      if (!user || user.role !== 'admin') {
        throw new Error('Only campus administrators can manage staff.');
      }
      if (!activePlugin.complaints.provisionStaffMember) {
        throw new Error('Staff provisioning is unavailable on this backend.');
      }
      const member = await activePlugin.complaints.provisionStaffMember(
        input,
        user
      );
      const refreshed = await activePlugin.complaints.listStaffDirectory(user);
      setStaffDirectory(refreshed);
      return member;
    },
    [activePlugin, user]
  );

  const loadComplaintUpdates = useCallback(
    async (complaintId: string) => {
      return activePlugin.complaints.listComplaintUpdates(
        complaintId,
        user ?? undefined
      );
    },
    [activePlugin, user]
  );

  const loadComplaintNotificationLogs = useCallback(
    async (complaintId: string) => {
      if (!activePlugin.complaints.listComplaintNotificationLogs) {
        return [];
      }
      return activePlugin.complaints.listComplaintNotificationLogs(
        complaintId,
        user ?? undefined
      );
    },
    [activePlugin, user]
  );

  const getLinkedProviders = useCallback(() => {
    return activePlugin.auth.getLinkedProviders?.() ?? [];
  }, [activePlugin]);

  const linkGoogleAccount = useCallback(async () => {
    if (!activePlugin.auth.linkGoogleAccount) {
      throw new Error('Account linking is unavailable on this backend.');
    }
    await activePlugin.auth.linkGoogleAccount();
  }, [activePlugin]);

  const linkEmailPassword = useCallback(
    async (password: string) => {
      if (!activePlugin.auth.linkEmailPassword) {
        throw new Error('Account linking is unavailable on this backend.');
      }
      await activePlugin.auth.linkEmailPassword(password);
    },
    [activePlugin]
  );

  const requireAdminPort = useCallback(() => {
    if (!activePlugin.admin) {
      throw new Error('Team management is unavailable on this backend.');
    }
    return activePlugin.admin;
  }, [activePlugin]);

  const listAdminUsers = useCallback(async () => {
    return requireAdminPort().listUsers();
  }, [requireAdminPort]);

  const updateAdminUserRole = useCallback(
    async (uid: string, role: UserRole) => {
      return requireAdminPort().updateUserRole(uid, role);
    },
    [requireAdminPort]
  );

  const setAdminUserActive = useCallback(
    async (uid: string, isActive: boolean) => {
      return requireAdminPort().setUserActive(uid, isActive);
    },
    [requireAdminPort]
  );

  const resendStaffInvite = useCallback(
    async (uid: string) => {
      return requireAdminPort().resendStaffInvite(uid);
    },
    [requireAdminPort]
  );

  const refreshAdminDirectory = useCallback(async () => {
    if (user?.role !== 'admin') return;
    try {
      const refreshed = await activePlugin.complaints.listStaffDirectory(user);
      setStaffDirectory(refreshed);
    } catch {
      setStaffDirectory([]);
    }
  }, [activePlugin, user]);

  const deleteAdminUser = useCallback(
    async (uid: string) => {
      await requireAdminPort().deleteUser(uid);
      setReloadNonce((n) => n + 1);
      await refreshAdminDirectory();
    },
    [requireAdminPort, refreshAdminDirectory]
  );

  const runAdminCleanup = useCallback(
    async (scope: AdminCleanupScope) => {
      const result = await requireAdminPort().runCleanup(scope);
      setReloadNonce((n) => n + 1);
      await refreshAdminDirectory();
      return result;
    },
    [requireAdminPort, refreshAdminDirectory]
  );

  const seedDemoData = useCallback(async () => {
    const result = await requireAdminPort().seedDemoData();
    setReloadNonce((n) => n + 1);
    await refreshAdminDirectory();
    return result;
  }, [requireAdminPort, refreshAdminDirectory]);

  const retryLoad = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  const value = useMemo<CampusDataContextValue>(
    () => ({
      user,
      authReady,
      isCloudAuthenticated,
      isDemoModeEnabled,
      activeProviderId,
      can,
      categories,
      staffDirectory: visibleStaffDirectory,
      complaints,
      loadingComplaints,
      dataError,
      signInWithGoogle,
      signInWithCredentials,
      registerStudent,
      sendPasswordReset,
      signInDemo,
      signOut,
      updateUserProfile,
      signingOut,
      getLinkedProviders,
      linkGoogleAccount,
      linkEmailPassword,
      submitComplaint,
      updateComplaintStatus,
      assignComplaintStaff,
      verifyComplaintResolution,
      provisionStaffMember,
      listAdminUsers,
      updateAdminUserRole,
      setAdminUserActive,
      resendStaffInvite,
      deleteAdminUser,
      runAdminCleanup,
      seedDemoData,
      loadComplaintUpdates,
      loadComplaintNotificationLogs,
      retryLoad,
    }),
    [
      user,
      authReady,
      isCloudAuthenticated,
      isDemoModeEnabled,
      activeProviderId,
      can,
      categories,
      visibleStaffDirectory,
      complaints,
      loadingComplaints,
      dataError,
      signInWithGoogle,
      signInWithCredentials,
      registerStudent,
      sendPasswordReset,
      signInDemo,
      signOut,
      updateUserProfile,
      signingOut,
      getLinkedProviders,
      linkGoogleAccount,
      linkEmailPassword,
      submitComplaint,
      updateComplaintStatus,
      assignComplaintStaff,
      verifyComplaintResolution,
      provisionStaffMember,
      listAdminUsers,
      updateAdminUserRole,
      setAdminUserActive,
      resendStaffInvite,
      deleteAdminUser,
      runAdminCleanup,
      seedDemoData,
      loadComplaintUpdates,
      loadComplaintNotificationLogs,
      retryLoad,
    ]
  );

  return (
    <CampusDataContext.Provider value={value}>
      {children}
    </CampusDataContext.Provider>
  );
}

export function useCampusData(): CampusDataContextValue {
  const ctx = useContext(CampusDataContext);
  if (!ctx) {
    throw new Error('useCampusData must be used inside CampusDataProvider.');
  }
  return ctx;
}
