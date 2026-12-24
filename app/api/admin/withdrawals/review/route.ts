import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/auth';
import { getDB } from '@/lib/server/db';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime = 'edge';
export async function POST(req: Request) {
  const originError=rejectCrossOrigin(req);if(originError)return originError;
  const admin=await requireAdmin();if(!admin)return NextResponse.json({error:'Admin access required.'},{status:403});
  if(!await rateLimit(req,'admin-withdrawal-review',admin.id,30,900))return NextResponse.json({error:'Too many requests.'},{status:429});
  let body:any;try{body=await req.json()}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
  const id=typeof body.id==='string'?body.id:'',action=body.action,note=typeof body.note==='string'?body.note.trim().slice(0,500):'';
  if(!id||!['approve','reject'].includes(action))return NextResponse.json({error:'Provide a request ID and approve/reject action.'},{status:400});
  const db=await getDB(),stamp=new Date().toISOString(),next=action==='approve'?'approved':'rejected';
  const update=db.prepare("UPDATE withdrawal_requests SET status=?,admin_note=?,reviewed_by=?,reviewed_at=? WHERE id=? AND status='pending' AND funding_source='sponsor_ad_revenue'")
    .bind(next,note,admin.id,stamp,id);
  const audit=db.prepare('INSERT INTO admin_audit_logs(id,admin_user_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?)')
    .bind(crypto.randomUUID(),admin.id,`withdrawal_${action}`,'withdrawal',id,note);
  const results=await db.batch([update,audit]);
  if(!results[0]?.meta?.changes)return NextResponse.json({error:'Request not found or already reviewed.'},{status:409});
  return NextResponse.json({ok:true,status:next,fundsRemainReserved:action==='approve'});
}
