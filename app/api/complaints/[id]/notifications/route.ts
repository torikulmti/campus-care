import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/server/auth/verify';
import { listComplaintNotificationLogsForActor } from '@/lib/server/repositories/complaint.repository';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRole(request, ['admin', 'staff']);
    const { id } = await context.params;
    const logs = await listComplaintNotificationLogsForActor(id, actor);
    return NextResponse.json(logs);
  } catch (err) {
    return toErrorResponse(err);
  }
}
