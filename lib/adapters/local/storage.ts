import {
  SEED_COMPLAINTS,
  SEED_UPDATES,
  STAFF_DIRECTORY,
} from '../../domain/seed-data';
import type {
  Complaint,
  ComplaintUpdate,
  StaffDirectoryMember,
  UserProfile,
} from '../../domain/types';

export interface StoredDemoAccount {
  profile: UserProfile;
  salt: string;
  passwordHash: string;
}

const KEYS = {
  complaints: 'smart_campus_complaints_v4',
  updates: 'smart_campus_updates_v4',
  accounts: 'smart_campus_accounts_v4',
  staff: 'smart_campus_staff_v4',
  activeSession: 'smart_campus_active_session_v4',
} as const;

function readJson<T>(storage: Storage | null, key: string, fallback: T): T {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(storage: Storage | null, key: string, value: unknown): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore restricted storage quotas
  }
}

function getLocalStorage(): Storage | null {
  return typeof window !== 'undefined' ? window.localStorage : null;
}

function getSessionStorage(): Storage | null {
  return typeof window !== 'undefined' ? window.sessionStorage : null;
}

export function loadLocalComplaints(): Complaint[] {
  const existing = readJson<Complaint[] | null>(
    getLocalStorage(),
    KEYS.complaints,
    null
  );
  if (existing && Array.isArray(existing) && existing.length > 0) {
    return existing;
  }
  const seeded = [...SEED_COMPLAINTS];
  writeJson(getLocalStorage(), KEYS.complaints, seeded);
  return seeded;
}

export function saveLocalComplaints(items: Complaint[]): void {
  writeJson(getLocalStorage(), KEYS.complaints, items);
}

export function loadLocalUpdates(): Record<string, ComplaintUpdate[]> {
  const existing = readJson<Record<string, ComplaintUpdate[]> | null>(
    getLocalStorage(),
    KEYS.updates,
    null
  );
  if (existing && typeof existing === 'object') {
    return existing;
  }
  const seeded = { ...SEED_UPDATES };
  writeJson(getLocalStorage(), KEYS.updates, seeded);
  return seeded;
}

export function saveLocalUpdates(
  updates: Record<string, ComplaintUpdate[]>
): void {
  writeJson(getLocalStorage(), KEYS.updates, updates);
}

export function loadRegisteredDemoAccounts(): StoredDemoAccount[] {
  return readJson<StoredDemoAccount[]>(getLocalStorage(), KEYS.accounts, []);
}

export function saveRegisteredDemoAccounts(
  accounts: StoredDemoAccount[]
): void {
  writeJson(getLocalStorage(), KEYS.accounts, accounts);
}

export function loadLocalStaffDirectory(): StaffDirectoryMember[] {
  const existing = readJson<StaffDirectoryMember[] | null>(
    getLocalStorage(),
    KEYS.staff,
    null
  );
  if (existing && Array.isArray(existing) && existing.length > 0) {
    return existing;
  }
  const seeded = [...STAFF_DIRECTORY];
  writeJson(getLocalStorage(), KEYS.staff, seeded);
  return seeded;
}

export function saveLocalStaffDirectory(items: StaffDirectoryMember[]): void {
  writeJson(getLocalStorage(), KEYS.staff, items);
}

/**
 * Active demo profile is kept strictly in sessionStorage (never storing auth tokens in localStorage).
 */
export function loadActiveDemoSession(): UserProfile | null {
  return readJson<UserProfile | null>(
    getSessionStorage(),
    KEYS.activeSession,
    null
  );
}

export function saveActiveDemoSession(user: UserProfile | null): void {
  const store = getSessionStorage();
  if (!store) return;
  try {
    if (!user) {
      store.removeItem(KEYS.activeSession);
    } else {
      store.setItem(KEYS.activeSession, JSON.stringify(user));
    }
  } catch {
    // Ignore storage errors
  }
}
