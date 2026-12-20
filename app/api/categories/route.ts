import { NextResponse } from 'next/server';
import { CAMPUS_CATEGORIES } from '@/lib/domain/categories';

export async function GET() {
  return NextResponse.json([...CAMPUS_CATEGORIES]);
}
