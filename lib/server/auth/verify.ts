import { createRemoteJWKSet, jwtVerify } from 'jose';
import { NextResponse } from 'next/server';
import { getServerAppConfig } from '@/config/app.config';
import type { UserProfile, UserRole } from '@/lib/domain/types';
import { syncSessionUser } from '@/lib/server/repositories/user.repository';

const FIREBASE_JWKS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
);

const firebaseJwks = createRemoteJWKSet(FIREBASE_JWKS_URL);

export interface VerifiedFirebaseClaims {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  photoURL?: string;
}

export class ApiAuthError extends Error {
  readonly status: number;

  constructor(message: string, status = 401) {
    super(message);
    this.name = 'ApiAuthError';
    this.status = status;
  }
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<VerifiedFirebaseClaims> {
  const config = getServerAppConfig();
  const projectId = config.auth.firebaseProjectId;

  const { payload } = await jwtVerify(idToken, firebaseJwks, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
  });

  const uid = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  const email =
    typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';

  if (!uid || !email) {
    throw new ApiAuthError('Invalid authentication token claims.', 401);
  }

  return {
    uid,
    email,
    emailVerified: payload.email_verified === true,
    name: typeof payload.name === 'string' ? payload.name.trim() : undefined,
    photoURL:
      typeof payload.picture === 'string' ? payload.picture.trim() : undefined,
  };
}

export function extractBearerToken(request: Request): string {
  const header = request.headers.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match?.[1]) {
    throw new ApiAuthError('Missing Bearer authentication token.', 401);
  }
  return match[1].trim();
}

export async function requireActor(
  request: Request,
  syncExtra?: { name?: string; studentId?: string; department?: string }
): Promise<UserProfile> {
  const token = extractBearerToken(request);
  let claims: VerifiedFirebaseClaims;
  try {
    claims = await verifyFirebaseIdToken(token);
  } catch (err) {
    if (err instanceof ApiAuthError) throw err;
    throw new ApiAuthError('Expired or invalid authentication token.', 401);
  }

  const user = await syncSessionUser(claims, syncExtra);
  return user;
}

export async function requireRole(
  request: Request,
  allowedRoles: readonly UserRole[]
): Promise<UserProfile> {
  const actor = await requireActor(request);
  if (!allowedRoles.includes(actor.role)) {
    throw new ApiAuthError(
      'Your campus role does not have permission to perform this action.',
      403
    );
  }
  return actor;
}

export function toErrorResponse(err: unknown): NextResponse {
  if (err instanceof ApiAuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name: string }).name === 'ZodError'
  ) {
    return NextResponse.json({ error: 'Validation failed.' }, { status: 400 });
  }
  if (
    err instanceof Error &&
    'status' in err &&
    typeof (err as { status?: unknown }).status === 'number' &&
    (err as { status: number }).status >= 400 &&
    (err as { status: number }).status <= 599
  ) {
    const status = (err as { status: number }).status;
    return NextResponse.json({ error: err.message }, { status });
  }
  console.error('Unhandled API error:', err);
  return NextResponse.json(
    { error: 'Server unavailable. Please try again shortly.' },
    { status: 503 }
  );
}
