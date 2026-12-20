import { NextResponse } from 'next/server';
import { provisionStaffSchema } from '@/lib/domain/schemas';
import { requireRole, toErrorResponse } from '@/lib/server/auth/verify';
import { dispatchStaffInviteEmail } from '@/lib/server/notifications/dispatch';
import {
  listStaffDirectoryRecords,
  provisionStaffRecord,
} from '@/lib/server/repositories/user.repository';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireRole(request, ['admin']);
    const staff = await listStaffDirectoryRecords();
    return NextResponse.json(staff);
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireRole(request, ['admin']);
    const body = await request.json();
    const parsed = provisionStaffSchema.parse(body);
    const member = await provisionStaffRecord(parsed);
    const inviteSent = member.uid.startsWith('pending-')
      ? await dispatchStaffInviteEmail(member)
      : false;
    return NextResponse.json({ ...member, inviteSent }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
