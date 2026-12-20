import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/server/auth/verify';
import { dispatchStaffInviteEmail } from '@/lib/server/notifications/dispatch';
import {
  AdminGuardError,
  getStaffDirectoryMemberRecord,
} from '@/lib/server/repositories/user.repository';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ uid: string }> }
) {
  try {
    await requireRole(request, ['admin']);
    const { uid } = await context.params;
    const member = await getStaffDirectoryMemberRecord(uid);
    if (!member) {
      throw new AdminGuardError('Staff member not found.', 404);
    }
    if (!member.uid.startsWith('pending-')) {
      throw new AdminGuardError(
        'This staff member has already activated their account.',
        409
      );
    }
    const sent = await dispatchStaffInviteEmail(member);
    return NextResponse.json({ sent });
  } catch (err) {
    return toErrorResponse(err);
  }
}
