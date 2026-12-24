import { NextResponse } from 'next/server';
import { getDB } from '@/lib/server/db';
import { hashPassword } from '@/lib/server/auth';
import { createAuthToken } from '@/lib/server/auth-tokens';
import { appUrl, sendAccountEmail, escapeHtml } from '@/lib/server/email';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime = 'edge';
export async function POST(req: Request) {
 const originError=rejectCrossOrigin(req);if(originError)return originError;
 let body:any;try{body=await req.json()}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 const email=typeof body.email==='string'?body.email.trim().toLowerCase():'',password=typeof body.password==='string'?body.password:'';
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||password.length<10||password.length>128)return NextResponse.json({error:'Enter a valid email and a password of 10–128 characters.'},{status:400});
 if(!await rateLimit(req,'signup',email,5,3600))return NextResponse.json({error:'Too many signup attempts. Try again later.'},{status:429});
 const db=await getDB(),id=crypto.randomUUID();
 try{await db.prepare('INSERT INTO users(id,email,password_hash,role,status) VALUES(?,?,?,\"user\",\"active\")').bind(id,email,await hashPassword(password)).run();}
 catch(e:any){if(String(e?.message||'').toLowerCase().includes('unique'))return NextResponse.json({error:'An account with this email already exists.'},{status:409});throw e;}
 const token=await createAuthToken(id,'verify_email',86400),link=`${await appUrl()}/api/auth/verify-email?token=${token}`;
 try{await sendAccountEmail(email,'Verify your EarnPlay email',`<p>Welcome to EarnPlay.</p><p><a href="${escapeHtml(link)}">Verify your email address</a></p><p>This link expires in 24 hours.</p>`);}
 catch{return NextResponse.json({ok:true,verificationRequired:true,message:'Account created, but the verification email could not be sent. Configure email delivery and request a new verification email.'},{status:202});}
 return NextResponse.json({ok:true,verificationRequired:true,message:'Account created. Check your email and verify your address before logging in.'},{status:201});
}