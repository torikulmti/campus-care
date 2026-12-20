import { z } from 'zod';

const dataProviderSchema = z.enum(['http', 'local']);
const emailProviderSchema = z.enum(['smtp', 'console']);

const publicEnvSchema = z.object({
  appUrl: z.string().url().default('http://localhost:3000'),
  dataProvider: dataProviderSchema.default('http'),
  apiBaseUrl: z.string().default(''),
  enableDemoMode: z.boolean().default(false),
  devAuthBypass: z.boolean().default(false),
  firebase: z.object({
    apiKey: z.string().default(''),
    authDomain: z.string().default(''),
    projectId: z.string().default(''),
    storageBucket: z.string().default(''),
    messagingSenderId: z.string().default(''),
    appId: z.string().default(''),
  }),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return value.toLowerCase() === 'true' || value === '1';
}

export function getPublicEnv(): PublicEnv {
  // Static property reads so Next.js/Turbopack inlines NEXT_PUBLIC_* into client bundles.
  return publicEnvSchema.parse({
    appUrl:
      process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    dataProvider: process.env.NEXT_PUBLIC_DATA_PROVIDER || 'http',
    apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || '',
    enableDemoMode: parseBool(process.env.NEXT_PUBLIC_ENABLE_DEMO_MODE, false),
    devAuthBypass: parseBool(process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS, false),
    firebase: {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
      messagingSenderId:
        process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
    },
  });
}

const serverEnvSchema = z.object({
  appUrl: z.string().url(),
  databaseUrl: z
    .string()
    .min(1, 'DATABASE_URL is required (Docker Postgres or Neon Cloud URL).'),
  firebaseProjectId: z.string().min(1, 'FIREBASE_PROJECT_ID is required.'),
  adminBootstrapEmails: z.array(z.string().email()),
  emailProvider: emailProviderSchema,
  smtp: z.object({
    host: z.string().min(1),
    port: z.coerce.number().int().min(1).max(65535),
    secure: z.boolean(),
    user: z.string(),
    pass: z.string(),
    fromName: z.string().min(1),
    fromEmail: z.string().email(),
  }),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedServerEnv: ServerEnv | null = null;

function parseEmailList(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);
}

export function getServerEnv(): ServerEnv {
  if (typeof window !== 'undefined') {
    throw new Error('getServerEnv() cannot be called in a browser bundle.');
  }
  if (cachedServerEnv) {
    return cachedServerEnv;
  }

  const smtpUser = process.env.SMTP_USER?.trim() || '';
  const fromEmail =
    process.env.SMTP_FROM_EMAIL?.trim() ||
    smtpUser ||
    'noreply@rmu.edu.bd';

  const parsed = serverEnvSchema.safeParse({
    appUrl:
      process.env.APP_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      'http://localhost:3000',
    databaseUrl: process.env.DATABASE_URL || '',
    firebaseProjectId:
      process.env.FIREBASE_PROJECT_ID ||
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
      '',
    adminBootstrapEmails: parseEmailList(process.env.ADMIN_BOOTSTRAP_EMAILS),
    emailProvider: process.env.EMAIL_PROVIDER || 'smtp',
    smtp: {
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: process.env.SMTP_PORT || '587',
      secure: parseBool(process.env.SMTP_SECURE, false),
      user: smtpUser,
      pass: process.env.SMTP_PASS || '',
      fromName: process.env.SMTP_FROM_NAME || 'Smart Campus IS · RMU',
      fromEmail,
    },
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid server environment configuration: ${details}`);
  }

  cachedServerEnv = parsed.data;
  return cachedServerEnv;
}

export function resetServerEnvCacheForTests(): void {
  cachedServerEnv = null;
}
