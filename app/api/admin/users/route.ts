import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/server/auth/verify';
import { listAdminUsers } from '@/lib/server/repositories/user.repository';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireRole(request, ['admin']);
    const users = await listAdminUsers();
    return NextResponse.json({ users });
  } catch (err) {
    return toErrorResponse(err);
  }
}
