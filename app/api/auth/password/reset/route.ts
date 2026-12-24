import { NextResponse } from 'next/server';
import { getDB } from '@/lib/server/db';
import { hashPassword } from '@/lib/server/auth';
import { findValidAuthToken } from '@/lib/server/auth-tokens';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime='edge';
export async function POST(req:Request){
  const originError=rejectCrossOrigin(req);if(originError)return originError;
  let body:any;try{body=await req.json()}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
  const token=typeof body.token==='string'?body.token:'',password=typeof body.password==='string'?body.password:'';
  if(password.length<10||password.length>128)return NextResponse.json({error:'Password must be 10–128 characters.'},{status:400});
  if(!await rateLimit(req,'password-reset',token.slice(0,64),5,900))return NextResponse.json({error:'Too many attempts.'},{status:429});
  const found=await findValidAuthToken(token,'password_reset');
  if(!found)return NextResponse.json({error:'Reset link is invalid or expired.'},{status:400});
  const db=await getDB(),stamp=new Date().toISOString();
  const result=await db.batch([
    db.prepare('UPDATE users SET password_hash=?,updated_at=? WHERE id=?').bind(await hashPassword(password),stamp,found.user_id),
    db.prepare('UPDATE auth_email_tokens SET used_at=? WHERE id=? AND used_at IS NULL').bind(stamp,found.token_id)
  ]);
  if(!result[1]?.meta?.changes)return NextResponse.json({error:'Reset link has already been used.'},{status:409});
  return NextResponse.json({ok:true,message:'Password updated. Please log in again.'});
}
