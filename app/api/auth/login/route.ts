import { NextResponse } from 'next/server';
import { getDB } from '@/lib/server/db';
import { setSession, verifyPassword } from '@/lib/server/auth';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime='edge';
export async function POST(req:Request){
 const originError=rejectCrossOrigin(req);if(originError)return originError;
 let body:any;try{body=await req.json()}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 const email=typeof body.email==='string'?body.email.trim().toLowerCase():'',password=typeof body.password==='string'?body.password:'';
 if(!email||email.length>254||!password||password.length>128)return NextResponse.json({error:'Enter your email and password.'},{status:400});
 if(!await rateLimit(req,'login',email,8,900))return NextResponse.json({error:'Too many login attempts. Try again later.'},{status:429});
 const db=await getDB(),user=await db.prepare('SELECT id,email,password_hash,role,status,email_verified_at,session_version FROM users WHERE email=?').bind(email).first<any>();
 if(!user||user.status!=='active'||!await verifyPassword(password,user.password_hash))return NextResponse.json({error:'Email or password is incorrect.'},{status:401});
 if(!user.email_verified_at)return NextResponse.json({error:'Please verify your email before logging in. You can request a new verification email.'},{status:403,headers:{'X-Account-Verification':'required'}});
 await setSession({id:user.id,email:user.email,role:user.role,sessionVersion:user.session_version});
 return NextResponse.json({ok:true,redirect:user.role==='admin'?'/admin/transactions':'/wallet/deposit'});
}