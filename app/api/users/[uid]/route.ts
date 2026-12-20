import { NextResponse } from 'next/server';
import { updateProfileSchema } from '@/lib/domain/schemas';
import {
  ApiAuthError,
  requireActor,
  toErrorResponse,
} from '@/lib/server/auth/verify';
import { updateUserProfileRecord } from '@/lib/server/repositories/user.repository';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ uid: string }> }
) {
  try {
    const actor = await requireActor(request);
    const { uid } = await context.params;

    if (actor.uid !== uid) {
      throw new ApiAuthError(
        'You can only update your own campus profile.',
        403
      );
    }

    const body = await request.json();
    const parsed = updateProfileSchema.parse(body);
    const updated = await updateUserProfileRecord(actor.uid, parsed);
    return NextResponse.json(updated);
  } catch (err) {
    return toErrorResponse(err);
  }
}
