import {
  DEMO_ADMIN_USER,
  DEMO_STAFF_USER,
  DEMO_STUDENT_USER,
} from '../../domain/seed-data';
import {
  loginCredentialsSchema,
  registerStudentPayloadSchema,
  updateProfileSchema,
} from '../../domain/schemas';
import type { UserProfile, UserRole } from '../../domain/types';
import type {
  AuthPort,
  LoginCredentialsInput,
  RegisterStudentInput,
  UpdateProfileInput,
} from '../../ports/contracts';
import { hashDemoPassword } from './crypto';
import {
  loadActiveDemoSession,
  loadLocalStaffDirectory,
  loadRegisteredDemoAccounts,
  saveActiveDemoSession,
  saveRegisteredDemoAccounts,
} from './storage';

const BUILTIN_DEMO_USERS: Record<UserRole, UserProfile> = {
  student: DEMO_STUDENT_USER,
  staff: DEMO_STAFF_USER,
  admin: DEMO_ADMIN_USER,
};

const BUILTIN_DEMO_PASSWORDS: Record<string, UserProfile> = {
  [DEMO_STUDENT_USER.email.toLowerCase()]: DEMO_STUDENT_USER,
  [DEMO_STAFF_USER.email.toLowerCase()]: DEMO_STAFF_USER,
  [DEMO_ADMIN_USER.email.toLowerCase()]: DEMO_ADMIN_USER,
};

export function createLocalAuthAdapter(): AuthPort {
  let activeUser: UserProfile | null = loadActiveDemoSession();
  const listeners = new Set<(user: UserProfile | null) => void>();

  const emit = (nextUser: UserProfile | null) => {
    activeUser = nextUser;
    saveActiveDemoSession(nextUser);
    for (const listener of listeners) {
      listener(nextUser);
    }
  };

  return {
    providerId: 'local',

    subscribeAuth(onChange) {
      listeners.add(onChange);
      onChange(activeUser);
      return () => {
        listeners.delete(onChange);
      };
    },

    async signInWithGoogle(): Promise<UserProfile> {
      const profile = { ...DEMO_STUDENT_USER };
      emit(profile);
      return profile;
    },

    async signInDemo(role: UserRole): Promise<UserProfile> {
      const base = BUILTIN_DEMO_USERS[role];
      const profile = { ...base };
      emit(profile);
      return profile;
    },

    async signInWithCredentials(
      input: LoginCredentialsInput
    ): Promise<UserProfile> {
      const parsed = loginCredentialsSchema.parse(input);
      const normalizedEmail = parsed.email.toLowerCase();

      // 1. Check built-in campus demo credentials (password: campus1234)
      const builtIn = BUILTIN_DEMO_PASSWORDS[normalizedEmail];
      if (builtIn) {
        if (parsed.password !== 'campus1234') {
          throw new Error(
            'Incorrect password. For campus demo accounts, use "campus1234" or select a role button below.'
          );
        }
        const profile = { ...builtIn };
        emit(profile);
        return profile;
      }

      const directoryStaff = loadLocalStaffDirectory().find(
        (member) => member.email.toLowerCase() === normalizedEmail
      );
      if (directoryStaff) {
        if (parsed.password !== 'campus1234') {
          throw new Error(
            'Incorrect password. For campus demo accounts, use "campus1234" or select a role button below.'
          );
        }
        const profile: UserProfile = {
          uid: directoryStaff.uid,
          name: directoryStaff.name,
          email: directoryStaff.email.toLowerCase(),
          role: 'staff',
          department: directoryStaff.department,
          specialty: directoryStaff.specialty,
          createdAt: DEMO_STAFF_USER.createdAt,
        };
        emit(profile);
        return profile;
      }

      // 2. Check registered student accounts
      const accounts = loadRegisteredDemoAccounts();
      const matched = accounts.find(
        (acc) => acc.profile.email.toLowerCase() === normalizedEmail
      );
      if (!matched) {
        throw new Error(
          'No campus account found for that email. Register as a student or choose a quick portal role.'
        );
      }

      const candidateHash = await hashDemoPassword(
        parsed.password,
        matched.salt
      );
      if (candidateHash !== matched.passwordHash) {
        throw new Error('Incorrect password. Please check your credentials.');
      }

      const profile = { ...matched.profile };
      emit(profile);
      return profile;
    },

    async registerStudent(input: RegisterStudentInput): Promise<UserProfile> {
      const parsed = registerStudentPayloadSchema.parse(input);
      const normalizedEmail = parsed.email.toLowerCase();

      if (BUILTIN_DEMO_PASSWORDS[normalizedEmail]) {
        throw new Error(
          'That campus email is already registered. Sign in instead.'
        );
      }

      const accounts = loadRegisteredDemoAccounts();
      if (
        accounts.some(
          (acc) => acc.profile.email.toLowerCase() === normalizedEmail
        )
      ) {
        throw new Error(
          'An account with this email already exists. Please sign in.'
        );
      }

      const now = new Date().toISOString();
      const salt = `rmu-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      const passwordHash = await hashDemoPassword(parsed.password, salt);

      // Registration strictly creates a 'student' account (never staff or admin)
      const profile: UserProfile = {
        uid: `student-${Date.now().toString(36)}`,
        name: parsed.name,
        email: normalizedEmail,
        role: 'student',
        studentId: parsed.studentId,
        department: parsed.department,
        createdAt: now,
      };

      saveRegisteredDemoAccounts([
        ...accounts,
        { profile, salt, passwordHash },
      ]);
      emit(profile);
      return profile;
    },

    async sendPasswordReset(): Promise<void> {
      throw new Error(
        'Demo accounts use password "campus1234". Password reset emails require Firebase Auth.'
      );
    },

    getLinkedProviders() {
      return ['password'];
    },

    async linkGoogleAccount(): Promise<void> {
      throw new Error(
        'Account linking is available in the live backend, not in demo mode.'
      );
    },

    async linkEmailPassword(): Promise<void> {
      throw new Error(
        'Account linking is available in the live backend, not in demo mode.'
      );
    },

    async signOut(): Promise<void> {
      emit(null);
    },

    async updateProfile(
      user: UserProfile,
      input: UpdateProfileInput
    ): Promise<UserProfile> {
      const parsed = updateProfileSchema.parse(input);
      const normalizedUni =
        parsed.universityEmail?.trim().toLowerCase() || undefined;
      const channel =
        parsed.notificationChannel === 'university' && !normalizedUni
          ? 'login'
          : (parsed.notificationChannel ?? 'login');

      const updated: UserProfile = {
        ...user,
        name: parsed.name,
        studentId: parsed.studentId?.trim() || undefined,
        department: parsed.department?.trim() || undefined,
        universityEmail: normalizedUni,
        notificationChannel: channel,
      };

      const accounts = loadRegisteredDemoAccounts();
      const idx = accounts.findIndex((acc) => acc.profile.uid === user.uid);
      if (idx >= 0) {
        const nextAccounts = [...accounts];
        nextAccounts[idx] = { ...nextAccounts[idx], profile: updated };
        saveRegisteredDemoAccounts(nextAccounts);
      }

      emit(updated);
      return updated;
    },
  };
}
