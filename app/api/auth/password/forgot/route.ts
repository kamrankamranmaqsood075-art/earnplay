import {NextResponse} from 'next/server';
import {getDB} from '@/lib/server/db';
import {createAuthToken} from '@/lib/server/auth-tokens';
import {sendAccountEmail,escapeHtml,appUrl} from '@/lib/server/email';
import {rateLimit,rejectCrossOrigin} from '@/lib/server/request-security';
export const runtime='edge';
export async function POST(req:Request){
 const originError=rejectCrossOrigin(req);if(originError)return originError;
 let body:any;try{body=await req.json()}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return NextResponse.json({error:'Enter a valid email.'},{status:400});
 if(!await rateLimit(req,'password-forgot',email,3,3600))return NextResponse.json({message:'If the account exists, reset instructions will be sent.'});
 try{const db=await getDB(),user=await db.prepare("SELECT id,email FROM users WHERE email=? AND status='active'").bind(email).first<{id:string;email:string}>();
  if(user){const token=await createAuthToken(user.id,'password_reset',1800),link=`${await appUrl()}/reset-password?token=${token}`;await sendAccountEmail(user.email,'Reset your EarnPlay password',`<p>Use this link within 30 minutes to reset your password:</p><p><a href="${escapeHtml(link)}">Reset password</a></p><p>If you did not request this, ignore this email.</p>`);}
 }catch{/* Keep response generic; do not reveal whether an account exists. */}
 return NextResponse.json({message:'If the account exists, reset instructions will be sent.'});
}