import type {
  AssignComplaintInput,
  CreateComplaintInput,
  LoginCredentialsInput,
  ProvisionStaffInput,
  RegisterStudentInput,
  UpdateComplaintStatusInput,
  UpdateProfileInput,
  VerifyComplaintInput,
} from '../domain/schemas';
import type { AdminCleanupScope } from '../domain/constants';
import type {
  CategoryDefinition,
  Complaint,
  ComplaintUpdate,
  NotificationLogEntry,
  StaffDirectoryMember,
  UserProfile,
  UserRole,
} from '../domain/types';

export type {
  AssignComplaintInput,
  CreateComplaintInput,
  LoginCredentialsInput,
  ProvisionStaffInput,
  RegisterStudentInput,
  UpdateComplaintStatusInput,
  UpdateProfileInput,
  VerifyComplaintInput,
};

export type DataProviderId = 'http' | 'local';

export type Unsubscribe = () => void;

/**
 * Segregated Auth Ports (ISP):
 * Consumers and adapters depend only on the auth capabilities they use.
 */
export interface AuthSessionPort {
  readonly providerId: DataProviderId;
  subscribeAuth(onChange: (user: UserProfile | null) => void): Unsubscribe;
  signOut(): Promise<void>;
  updateProfile(
    user: UserProfile,
    input: UpdateProfileInput
  ): Promise<UserProfile>;
  getLinkedProviders?(): string[];
  linkGoogleAccount?(): Promise<void>;
  linkEmailPassword?(password: string): Promise<void>;
}

export interface OAuthSignInPort {
  signInWithGoogle(): Promise<UserProfile>;
}

export interface CredentialsAuthPort {
  signInWithCredentials(input: LoginCredentialsInput): Promise<UserProfile>;
  registerStudent(input: RegisterStudentInput): Promise<UserProfile>;
  sendPasswordReset(email: string): Promise<void>;
}

export interface DemoAuthPort {
  signInDemo(role: UserRole): Promise<UserProfile>;
}

/**
 * AuthPort — Full authentication & user profile contract for backend plugins.
 */
export interface AuthPort
  extends AuthSessionPort,
    OAuthSignInPort,
    Partial<CredentialsAuthPort>,
    Partial<DemoAuthPort> {}

/**
 * Segregated Complaint Repository Ports (ISP):
 * Separates catalog lookups, read subscriptions, student writes, and staff/admin writes.
 */
export interface ComplaintCatalogPort {
  listCategories(): Promise<CategoryDefinition[]>;
  listStaffDirectory(actor: UserProfile): Promise<StaffDirectoryMember[]>;
}

export interface ComplaintReadPort {
  subscribeComplaints(
    user: UserProfile,
    onData: (complaints: Complaint[]) => void,
    onError: (error: Error) => void
  ): Unsubscribe;
  listComplaintUpdates(
    complaintId: string,
    actor?: UserProfile
  ): Promise<ComplaintUpdate[]>;
  listComplaintNotificationLogs?(
    complaintId: string,
    actor?: UserProfile
  ): Promise<NotificationLogEntry[]>;
}

export interface ComplaintStudentWritePort {
  createComplaint(
    input: CreateComplaintInput,
    actor: UserProfile
  ): Promise<Complaint>;
  verifyComplaintResolution?(
    input: VerifyComplaintInput,
    actor: UserProfile
  ): Promise<ComplaintUpdate>;
}

export interface ComplaintStaffWritePort {
  updateComplaintStatus(
    input: UpdateComplaintStatusInput,
    actor: UserProfile
  ): Promise<ComplaintUpdate>;
  assignComplaintStaff(
    input: AssignComplaintInput,
    actor: UserProfile
  ): Promise<ComplaintUpdate>;
  provisionStaffMember?(
    input: ProvisionStaffInput,
    actor: UserProfile
  ): Promise<StaffDirectoryMember>;
}

/**
 * ComplaintRepository — Composed persistence contract for campus complaints.
 * Enforces strict role-scoped access (student: own, staff: assigned, admin: all).
 */
export interface ComplaintRepository
  extends ComplaintCatalogPort,
    ComplaintReadPort,
    ComplaintStudentWritePort,
    ComplaintStaffWritePort {
  readonly providerId: DataProviderId;
}

export interface AdminUserRecord {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  department?: string;
  studentId?: string;
  isActive: boolean;
  pendingActivation: boolean;
  isBootstrapAdmin: boolean;
  isDemoSeed?: boolean;
  createdAt: string;
}

export interface AdminCleanupResult {
  scope: AdminCleanupScope;
  deletedComplaints: number;
  deletedUsers: number;
  deletedBlobs: number;
  skippedUsers: number;
}

export interface AdminSeedResult {
  seededUsers: number;
  seededComplaints: number;
  seededUpdates: number;
  skippedUsers: number;
  skippedComplaints: number;
}

export interface AdminManagementPort {
  listUsers(): Promise<AdminUserRecord[]>;
  updateUserRole(uid: string, role: UserRole): Promise<AdminUserRecord>;
  setUserActive(uid: string, isActive: boolean): Promise<AdminUserRecord>;
  resendStaffInvite(uid: string): Promise<void>;
  deleteUser(uid: string): Promise<void>;
  runCleanup(scope: AdminCleanupScope): Promise<AdminCleanupResult>;
  seedDemoData(): Promise<AdminSeedResult>;
}

export interface CampusBackendPlugin {
  readonly id: DataProviderId;
  readonly label: string;
  readonly auth: AuthPort;
  readonly complaints: ComplaintRepository;
  readonly admin?: AdminManagementPort;
}
