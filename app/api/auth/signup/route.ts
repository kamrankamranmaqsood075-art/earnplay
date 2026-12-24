import { NextResponse } from 'next/server';
import { getDB } from '@/lib/server/db';
import { hashPassword, setSession } from '@/lib/server/auth';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';

export const runtime = 'edge';
export async function POST(req: Request) {
  const originError = rejectCrossOrigin(req); if (originError) return originError;
  let body: any; try { body = await req.json(); } catch { return NextResponse.json({error:'Invalid request.'},{status:400}); }
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 10 || password.length > 128) {
    return NextResponse.json({error:'Enter a valid email and a password of 10–128 characters.'},{status:400});
  }
  if (!await rateLimit(req,'signup',email,5,3600)) return NextResponse.json({error:'Too many signup attempts. Try again later.'},{status:429});
  const db = await getDB(), id = crypto.randomUUID();
  try {
    await db.prepare('INSERT INTO users(id,email,password_hash,role,status) VALUES(?,?,?,"user","active")')
      .bind(id,email,await hashPassword(password)).run();
  } catch (e: any) {
    if (String(e?.message || '').toLowerCase().includes('unique')) return NextResponse.json({error:'An account with this email already exists.'},{status:409});
    throw e;
  }
  await setSession({id,email,role:'user'});
  return NextResponse.json({ok:true,redirect:'/wallet/deposit'},{status:201});
}
