import {NextResponse} from 'next/server';
import {getDB} from '@/lib/server/db';
import {hashPassword} from '@/lib/server/auth';
import {findValidAuthToken} from '@/lib/server/auth-tokens';
import {rateLimit,rejectCrossOrigin} from '@/lib/server/request-security';
export const runtime='edge';
export async function POST(req:Request){
 const originError=rejectCrossOrigin(req);if(originError)return originError;
 let body:any;try{body=await req.json()}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 const token=typeof body.token==='string'?body.token:'',password=typeof body.password==='string'?body.password:'';
 if(password.length<10||password.length>128)return NextResponse.json({error:'Password must be 10–128 characters.'},{status:400});
 if(!await rateLimit(req,'password-reset',token.slice(0,64),5,900))return NextResponse.json({error:'Too many attempts.'},{status:429});
 const found=await findValidAuthToken(token,'password_reset');if(!found)return NextResponse.json({error:'Reset link is invalid or expired.'},{status:400});
 const db=await getDB(),stamp=`${new Date().toISOString()}:${crypto.randomUUID()}`,hash=await hashPassword(password),updatedAt=new Date().toISOString();
 const results=await db.batch([
  db.prepare('UPDATE auth_email_tokens SET used_at=? WHERE id=? AND used_at IS NULL AND expires_at>?').bind(stamp,found.token_id,Math.floor(Date.now()/1000)),
  db.prepare('UPDATE users SET password_hash=?,session_version=session_version+1,updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM auth_email_tokens WHERE id=? AND used_at=?)').bind(hash,updatedAt,found.user_id,found.token_id,stamp)
 ]);
 if(!results[0]?.meta?.changes||!results[1]?.meta?.changes)return NextResponse.json({error:'Reset link is invalid, expired or already used.'},{status:409});
 return NextResponse.json({ok:true,message:'Password updated. All existing sessions have been signed out; please log in again.'});
}