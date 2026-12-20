import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  linkWithPopup,
  onIdTokenChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile as updateFirebaseAuthProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  loginCredentialsSchema,
  registerStudentPayloadSchema,
  resetPasswordSchema,
} from '../../domain/schemas';
import type {
  LoginCredentialsInput,
  RegisterStudentInput,
} from '../../ports/contracts';
import {
  auth,
  googleAuthProvider,
  mapFirebaseAuthError,
  requireFirebaseAuth,
} from './firebase-client';

export async function getCurrentFirebaseIdToken(
  forceRefresh = false
): Promise<string | null> {
  if (!auth?.currentUser) return null;
  return auth.currentUser.getIdToken(forceRefresh);
}

export async function signInFirebaseWithGoogle(): Promise<FirebaseUser> {
  const fbAuth = requireFirebaseAuth();
  try {
    const result = await signInWithPopup(fbAuth, googleAuthProvider);
    return result.user;
  } catch (err) {
    throw mapFirebaseAuthError(err);
  }
}

export async function signInFirebaseWithCredentials(
  input: LoginCredentialsInput
): Promise<FirebaseUser> {
  const parsed = loginCredentialsSchema.parse(input);
  const fbAuth = requireFirebaseAuth();
  try {
    const result = await signInWithEmailAndPassword(
      fbAuth,
      parsed.email,
      parsed.password
    );
    return result.user;
  } catch (err) {
    throw mapFirebaseAuthError(err);
  }
}

export async function registerFirebaseStudent(
  input: RegisterStudentInput
): Promise<{ fbUser: FirebaseUser; parsed: RegisterStudentInput }> {
  const parsed = registerStudentPayloadSchema.parse(input);
  const fbAuth = requireFirebaseAuth();
  try {
    const result = await createUserWithEmailAndPassword(
      fbAuth,
      parsed.email,
      parsed.password
    );
    await updateFirebaseAuthProfile(result.user, {
      displayName: parsed.name,
    });
    // Verification email is best-effort; students can submit immediately
    void sendEmailVerification(result.user).catch(() => undefined);
    return { fbUser: result.user, parsed };
  } catch (err) {
    throw mapFirebaseAuthError(err);
  }
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  const parsed = resetPasswordSchema.parse({ email });
  const fbAuth = requireFirebaseAuth();
  try {
    await sendPasswordResetEmail(fbAuth, parsed.email);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-email'
    ) {
      throw new Error(
        'If an account exists for that email, a password reset link has been sent to it.'
      );
    }
    throw mapFirebaseAuthError(err);
  }
}

export function getFirebaseLinkedProviders(): string[] {
  if (!auth?.currentUser) return [];
  return auth.currentUser.providerData.map((entry) => entry.providerId);
}

export async function linkGoogleAccount(): Promise<void> {
  const fbAuth = requireFirebaseAuth();
  if (!fbAuth.currentUser) {
    throw new Error('Sign in first, then link your Google account.');
  }
  try {
    await linkWithPopup(fbAuth.currentUser, googleAuthProvider);
  } catch (err) {
    throw mapFirebaseAuthError(err);
  }
}

export async function linkEmailPassword(password: string): Promise<void> {
  const fbAuth = requireFirebaseAuth();
  const current = fbAuth.currentUser;
  if (!current?.email) {
    throw new Error('Sign in first, then add a password to this account.');
  }
  try {
    await linkWithCredential(
      current,
      EmailAuthProvider.credential(current.email, password)
    );
  } catch (err) {
    throw mapFirebaseAuthError(err);
  }
}

export async function signOutFirebase(): Promise<void> {
  if (!auth) return;
  await firebaseSignOut(auth);
}

export function subscribeFirebaseIdToken(
  onChange: (fbUser: FirebaseUser | null) => void
): () => void {
  if (!auth) {
    onChange(null);
    return () => undefined;
  }
  return onIdTokenChanged(auth, onChange);
}
