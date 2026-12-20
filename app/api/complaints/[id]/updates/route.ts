import { NextResponse } from 'next/server';
import { requireActor, toErrorResponse } from '@/lib/server/auth/verify';
import { listComplaintUpdatesForActor } from '@/lib/server/repositories/complaint.repository';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireActor(request);
    const { id } = await context.params;
    const updates = await listComplaintUpdatesForActor(id, actor);
    return NextResponse.json(updates);
  } catch (err) {
    return toErrorResponse(err);
  }
}
