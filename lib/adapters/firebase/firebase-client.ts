import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { getClientAppConfig } from '@/config/app.config';

const { firebase: firebaseEnv } = getClientAppConfig();

export const isFirebaseClientConfigured = Boolean(
  firebaseEnv.apiKey && firebaseEnv.projectId && firebaseEnv.authDomain
);

function getOrCreateFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseClientConfigured) {
    return null;
  }
  return getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        apiKey: firebaseEnv.apiKey,
        authDomain: firebaseEnv.authDomain,
        projectId: firebaseEnv.projectId,
        storageBucket: firebaseEnv.storageBucket || undefined,
        messagingSenderId: firebaseEnv.messagingSenderId || undefined,
        appId: firebaseEnv.appId || undefined,
      });
}

const app = getOrCreateFirebaseApp();

export const auth: Auth | null = app ? getAuth(app) : null;

export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export function requireFirebaseAuth(): Auth {
  if (!auth) {
    throw new Error(
      'Firebase Authentication is not configured. Check NEXT_PUBLIC_FIREBASE_* values in .env.'
    );
  }
  return auth;
}

export function mapFirebaseAuthError(error: unknown): Error {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new Error('Invalid campus email or password. Please try again.');
    case 'auth/email-already-in-use':
      return new Error(
        'An account with this email already exists. Sign in instead.'
      );
    case 'auth/weak-password':
      return new Error(
        'Password is too weak. Use at least 8 characters with letters and numbers.'
      );
    case 'auth/too-many-requests':
      return new Error(
        'Too many failed attempts. Wait a moment before trying again.'
      );
    case 'auth/popup-closed-by-user':
      return new Error(
        'Google sign-in popup was closed before completing. Click the button again whenever you are ready.'
      );
    case 'auth/cancelled-popup-request':
      return new Error(
        'Another sign-in window is already open. Complete or close it before trying again.'
      );
    case 'auth/popup-blocked':
      return new Error(
        'Your browser blocked the Google sign-in popup. Allow popups for this site or use email credentials below.'
      );
    case 'auth/network-request-failed':
      return new Error(
        'Network connection interrupted during sign-in. Check your connection and retry.'
      );
    case 'auth/unauthorized-domain':
      return new Error(
        'Google sign-in is not enabled on this domain yet. Add it in Firebase Console or use email/demo sign-in.'
      );
    case 'auth/operation-not-allowed':
      return new Error(
        'This sign-in method is not enabled yet. Enable it in Firebase Authentication settings or use another sign-in option.'
      );
    case 'auth/invalid-api-key':
      return new Error(
        'Sign-in is misconfigured on the server. Check the Firebase configuration and try again later.'
      );
    case 'auth/account-exists-with-different-credential':
      return new Error(
        'An account already exists with this email under another sign-in method. Sign in with that method first, then link accounts from your Account page.'
      );
    case 'auth/requires-recent-login':
      return new Error(
        'For your security, sign out and sign back in first, then link accounts again.'
      );
    case 'auth/provider-already-linked':
    case 'auth/credential-already-in-use':
      return new Error(
        'This sign-in method is already linked to your account (or to another account with the same email).'
      );
    default:
      if (error instanceof Error && error.message) {
        return new Error(error.message);
      }
      return new Error('Unable to complete sign-in. Please try again.');
  }
}
