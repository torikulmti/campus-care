import { NextResponse } from 'next/server';
import { adminCleanupSchema } from '@/lib/domain/schemas';
import { requireRole, toErrorResponse } from '@/lib/server/auth/verify';
import { runAdminCleanup } from '@/lib/server/repositories/cleanup.repository';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const actor = await requireRole(request, ['admin']);
    const body = await request.json().catch(() => ({}));
    const parsed = adminCleanupSchema.parse(body);
    const result = await runAdminCleanup(parsed.scope, {
      actorUid: actor.uid,
    });
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
