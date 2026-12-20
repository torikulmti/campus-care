import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/server/auth/verify';
import { runDemoSeed } from '@/lib/server/repositories/seed.repository';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await requireRole(request, ['admin']);
    const result = await runDemoSeed();
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
