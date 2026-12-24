import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/auth';
import { getDB } from '@/lib/server/db';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime = 'edge';
export async function POST(req: Request) {
  const originError=rejectCrossOrigin(req); if(originError)return originError;
  const admin=await requireAdmin(); if(!admin)return NextResponse.json({error:'Admin access required.'},{status:403});
  if(!await rateLimit(req,'admin-deposit-review',admin.id,30,900))return NextResponse.json({error:'Too many requests.'},{status:429});
  let body:any;try{body=await req.json()}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
  const id=typeof body.id==='string'?body.id:'', action=body.action;
  const note=typeof body.note==='string'?body.note.trim().slice(0,500):'';
  if(!id||!['approve','reject'].includes(action))return NextResponse.json({error:'Provide a request ID and approve/reject action.'},{status:400});
  const db=await getDB(), stamp=new Date().toISOString(), auditId=crypto.randomUUID(), ledgerId=crypto.randomUUID();
  const next=action==='approve'?'approved':'rejected';
  const update=db.prepare("UPDATE deposit_requests SET status=?,admin_note=?,reviewed_by=?,reviewed_at=? WHERE id=? AND status='pending'")
    .bind(next,note,admin.id,stamp,id);
  const credit=db.prepare(`INSERT OR IGNORE INTO wallet_ledger(id,user_id,request_type,request_id,direction,amount_pkr,description)
    SELECT ?,user_id,'deposit',id,'credit',amount_pkr,'Admin-approved deposit'
    FROM deposit_requests WHERE id=? AND status='approved' AND reviewed_by=? AND reviewed_at=?`)
    .bind(ledgerId,id,admin.id,stamp);
  const audit=db.prepare('INSERT INTO admin_audit_logs(id,admin_user_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?)')
    .bind(auditId,admin.id,`deposit_${action}`,'deposit',id,note);
  const results=await db.batch([update,credit,audit]);
  if(!(results[0]?.meta?.changes))return NextResponse.json({error:'Request not found or it has already been reviewed.'},{status:409});
  return NextResponse.json({ok:true,status:next,walletCredited:action==='approve'});
}
