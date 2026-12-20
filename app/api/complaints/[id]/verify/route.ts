import { NextResponse } from 'next/server';
import { verifyComplaintSchema } from '@/lib/domain/schemas';
import { requireRole, toErrorResponse } from '@/lib/server/auth/verify';
import { dispatchStudentVerificationEmails } from '@/lib/server/notifications/dispatch';
import { verifyComplaintForStudent } from '@/lib/server/repositories/complaint.repository';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRole(request, ['student']);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = verifyComplaintSchema.parse({
      ...body,
      complaintId: id,
    });

    const result = await verifyComplaintForStudent(parsed, actor);
    const emailSummary = await dispatchStudentVerificationEmails({
      complaint: result.complaint,
      action: parsed.action,
      studentName: actor.name,
      comment: parsed.comment,
    }).catch((err) => {
      console.error('[EmailDispatch] dispatchStudentVerificationEmails failed:', err);
      return { sent: 0, failed: 1, skipped: 0 };
    });

    return NextResponse.json({ ...result.updateEntry, emailSummary });
  } catch (err) {
    return toErrorResponse(err);
  }
}
