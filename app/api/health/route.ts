import { sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getServerAppConfig } from '@/config/app.config';
import { getDb } from '@/db';
import { getEmailAdapter } from '@/lib/adapters/email/email-registry';
import { requireRole, toErrorResponse } from '@/lib/server/auth/verify';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const deepCheck = url.searchParams.get('deep') === 'true';

  if (deepCheck) {
    try {
      await requireRole(request, ['admin']);
    } catch (err) {
      return toErrorResponse(err);
    }
  }

  let dbStatus: 'ok' | 'error' = 'ok';
  let dbError: string | undefined;

  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    const schemaProbe = await db.execute<{ users_table: string | null }>(
      sql`SELECT to_regclass('public.users') AS users_table`
    );
    const firstRow = Array.isArray(schemaProbe)
      ? schemaProbe[0]
      : (schemaProbe as { rows?: Array<{ users_table: string | null }> }).rows?.[0];
    if (!firstRow?.users_table) {
      throw new Error('Database schema is missing (users table not found).');
    }
  } catch (err) {
    dbStatus = 'error';
    if (process.env.NODE_ENV !== 'production') {
      dbError =
        err instanceof Error ? err.message : 'Database connection failed';
    }
  }

  let emailStatus: 'configured' | 'unconfigured' | 'error' = 'unconfigured';
  let emailProvider = 'smtp';

  try {
    const config = getServerAppConfig();
    emailProvider = config.email.provider;
    if (deepCheck) {
      const adapter = getEmailAdapter();
      const ok = await adapter.verifyConnection();
      emailStatus = ok ? 'configured' : 'unconfigured';
    } else {
      const hasSmtpCreds = Boolean(
        config.email.smtp.user && config.email.smtp.pass
      );
      emailStatus =
        emailProvider === 'console' || hasSmtpCreds
          ? 'configured'
          : 'unconfigured';
    }
  } catch {
    emailStatus = 'error';
  }

  const healthy = dbStatus === 'ok';
  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      database: dbStatus,
      ...(dbError ? { dbError } : {}),
      email: {
        provider: emailProvider,
        status: emailStatus,
      },
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 }
  );
}
