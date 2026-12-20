import { NextResponse } from 'next/server';
import { adminUpdateUserSchema } from '@/lib/domain/schemas';
import { requireRole, toErrorResponse } from '@/lib/server/auth/verify';
import { updateAdminUserRecord } from '@/lib/server/repositories/user.repository';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ uid: string }> }
) {
  try {
    const actor = await requireRole(request, ['admin']);
    const { uid } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = adminUpdateUserSchema.parse(body);

    const updated = await updateAdminUserRecord(actor, uid, parsed);
    return NextResponse.json(updated);
  } catch (err) {
    return toErrorResponse(err);
  }
}
