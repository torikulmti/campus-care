import { NextResponse } from 'next/server';
import { sessionSyncPayloadSchema } from '@/lib/domain/schemas';
import { requireActor, toErrorResponse } from '@/lib/server/auth/verify';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const user = await requireActor(request);
    return NextResponse.json({ user });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json().catch(() => ({}));
    const extra = sessionSyncPayloadSchema.parse(rawBody);
    const user = await requireActor(request, extra);
    return NextResponse.json({ user });
  } catch (err) {
    return toErrorResponse(err);
  }
}
