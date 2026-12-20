import { NextResponse } from 'next/server';
import { updateComplaintStatusSchema } from '@/lib/domain/schemas';
import { requireRole, toErrorResponse } from '@/lib/server/auth/verify';
import { dispatchMutationEmails } from '@/lib/server/notifications/dispatch';
import { updateComplaintStatusForActor } from '@/lib/server/repositories/complaint.repository';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRole(request, ['admin', 'staff']);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateComplaintStatusSchema.parse({
      ...body,
      complaintId: id,
    });

    const result = await updateComplaintStatusForActor(parsed, actor);
    const emailSummary = await dispatchMutationEmails({
      complaint: result.complaint,
      actor,
      comment: parsed.comment,
      isInternal: Boolean(parsed.isInternal),
      previousStaffUid: result.previousStaffUid,
    }).catch((err) => {
      console.error('[EmailDispatch] dispatchMutationEmails failed:', err);
      return { sent: 0, failed: 1, skipped: 0 };
    });

    return NextResponse.json({ ...result.updateEntry, emailSummary });
  } catch (err) {
    return toErrorResponse(err);
  }
}
