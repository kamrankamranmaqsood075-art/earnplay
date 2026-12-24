import { NextResponse } from 'next/server';
import { clearSession } from '@/lib/server/auth';
import { rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime = 'edge';
export async function POST(req: Request) {
  const originError = rejectCrossOrigin(req); if (originError) return originError;
  await clearSession();
  return NextResponse.json({ok:true});
}
