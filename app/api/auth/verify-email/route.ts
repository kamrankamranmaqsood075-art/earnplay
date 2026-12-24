import { NextResponse } from 'next/server';
import { getDB } from '@/lib/server/db';
import { findValidAuthToken } from '@/lib/server/auth-tokens';
import { rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime='edge';
export async function GET(req:Request){
  const url=new URL(req.url),token=url.searchParams.get('token')||'';
  const found=await findValidAuthToken(token,'verify_email');
  if(!found)return NextResponse.redirect(new URL('/login?verification=invalid',url.origin));
  const db=await getDB(),stamp=new Date().toISOString();
  const result=await db.batch([
    db.prepare('UPDATE users SET email_verified_at=?,updated_at=? WHERE id=? AND email_verified_at IS NULL').bind(stamp,stamp,found.user_id),
    db.prepare("UPDATE auth_email_tokens SET used_at=? WHERE id=? AND used_at IS NULL").bind(stamp,found.token_id)
  ]);
  if(!result[1]?.meta?.changes)return NextResponse.redirect(new URL('/login?verification=invalid',url.origin));
  return NextResponse.redirect(new URL('/login?verification=success',url.origin));
}
