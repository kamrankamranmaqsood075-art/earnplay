import {NextResponse} from 'next/server';
import {requireAdmin} from '@/lib/server/auth';
import {getDB} from '@/lib/server/db';
import {rateLimit,rejectCrossOrigin} from '@/lib/server/request-security';
export const runtime='edge';
export async function POST(req:Request){
 const originError=rejectCrossOrigin(req);if(originError)return originError;
 const admin=await requireAdmin();if(!admin)return NextResponse.json({error:'Admin access required.'},{status:403});
 if(!await rateLimit(req,'admin-withdrawal-paid',admin.id,30,900))return NextResponse.json({error:'Too many requests.'},{status:429});
 let body:any;try{body=await req.json()}catch{return NextResponse.json({error:'Invalid request.'},{status:400})}
 const id=typeof body.id==='string'?body.id:'',reference=typeof body.payoutReference==='string'?body.payoutReference.trim().slice(0,120):'',payoutAccountId=typeof body.payoutAccountId==='string'?body.payoutAccountId:'';
 if(!id||!reference||!payoutAccountId)return NextResponse.json({error:'Request ID, payout account and transfer reference are required.'},{status:400});
 const db=await getDB(),account=await db.prepare('SELECT id FROM payout_accounts WHERE id=? AND enabled=1').bind(payoutAccountId).first();
 if(!account)return NextResponse.json({error:'Payout account is not enabled.'},{status:400});
 const stamp=new Date().toISOString();
 const update=db.prepare("UPDATE withdrawal_requests SET status='paid',payout_reference=?,payout_account_id=?,reviewed_by=?,paid_at=? WHERE id=? AND status='approved' AND funding_source='sponsor_ad_revenue'").bind(reference,payoutAccountId,admin.id,stamp,id);
 const debit=db.prepare(`INSERT OR IGNORE INTO wallet_ledger(id,user_id,request_type,request_id,direction,amount_pkr,description,funding_source)
 SELECT ?,user_id,'withdrawal',id,'debit',amount_pkr,'Sponsor-funded reward payout',funding_source FROM withdrawal_requests
 WHERE id=? AND status='paid' AND reviewed_by=? AND paid_at=? AND payout_account_id=? AND funding_source='sponsor_ad_revenue'`).bind(crypto.randomUUID(),id,admin.id,stamp,payoutAccountId);
 const audit=db.prepare('INSERT INTO admin_audit_logs(id,admin_user_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),admin.id,'withdrawal_marked_paid','withdrawal',id,`account=${payoutAccountId}; reference=${reference}; source=sponsor_ad_revenue`);
 const results=await db.batch([update,debit,audit]);
 if(!results[0]?.meta?.changes)return NextResponse.json({error:'Sponsor-funded withdrawal not found or not approved.'},{status:409});
 return NextResponse.json({ok:true,status:'paid',walletDebited:true,transferSentBySystem:false});
}