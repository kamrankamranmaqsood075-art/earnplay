import {NextResponse} from 'next/server';
import {getDB} from '@/lib/server/db';
import {createAuthToken} from '@/lib/server/auth-tokens';
import {appUrl,sendAccountEmail,escapeHtml} from '@/lib/server/email';
import {rateLimit,rejectCrossOrigin} from '@/lib/server/request-security';
export const runtime='edge';
export async function POST(req:Request){
 const originError=rejectCrossOrigin(req);if(originError)return originError;
 let body:any;try{body=await req.json()}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return NextResponse.json({error:'Enter a valid email.'},{status:400});
 if(!await rateLimit(req,'verify-resend',email,3,3600))return NextResponse.json({message:'If verification is needed, an email will be sent.'});
 try{const db=await getDB(),user=await db.prepare("SELECT id,email,email_verified_at FROM users WHERE email=? AND status='active'").bind(email).first<any>();
  if(user&&!user.email_verified_at){const token=await createAuthToken(user.id,'verify_email',86400),link=`${await appUrl()}/api/auth/verify-email?token=${token}`;await sendAccountEmail(email,'Verify your EarnPlay email',`<p><a href="${escapeHtml(link)}">Verify your email address</a></p><p>This link expires in 24 hours.</p>`);}
 }catch{/* Keep response generic; do not reveal whether an account exists. */}
 return NextResponse.json({message:'If verification is needed, an email will be sent.'});
}