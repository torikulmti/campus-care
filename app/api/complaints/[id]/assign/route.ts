import { NextResponse } from 'next/server';
import { assignComplaintStaffSchema } from '@/lib/domain/schemas';
import { requireRole, toErrorResponse } from '@/lib/server/auth/verify';
import { dispatchMutationEmails } from '@/lib/server/notifications/dispatch';
import { assignStaffForAdmin } from '@/lib/server/repositories/complaint.repository';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRole(request, ['admin']);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = assignComplaintStaffSchema.parse({
      ...body,
      complaintId: id,
    });

    const result = await assignStaffForAdmin(parsed, actor);
    await dispatchMutationEmails({
      complaint: result.complaint,
      actor,
      comment: parsed.comment,
      isInternal: Boolean(parsed.isInternal),
      previousStaffUid: result.previousStaffUid,
    }).catch((err) => {
      console.error('[EmailDispatch] dispatchMutationEmails failed:', err);
    });

    return NextResponse.json(result.updateEntry);
  } catch (err) {
    return toErrorResponse(err);
  }
}
