import { NextResponse } from 'next/server';
import { createComplaintSchema } from '@/lib/domain/schemas';
import {
  requireActor,
  requireRole,
  toErrorResponse,
} from '@/lib/server/auth/verify';
import { dispatchSubmittedEmails } from '@/lib/server/notifications/dispatch';
import {
  createComplaintForStudent,
  listComplaintsForActor,
} from '@/lib/server/repositories/complaint.repository';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const actor = await requireActor(request);
    const items = await listComplaintsForActor(actor);
    return NextResponse.json(items);
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireRole(request, ['student']);
    const body = await request.json();
    const parsed = createComplaintSchema.parse(body);

    const created = await createComplaintForStudent(parsed, actor);
    const emailSummary = await dispatchSubmittedEmails(created).catch(
      (err) => {
        console.error(
          '[EmailDispatch] Submitted-emails dispatch failed:',
          err
        );
        return { sent: 0, failed: 1, skipped: 0 };
      }
    );

    return NextResponse.json({ ...created, emailSummary }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
