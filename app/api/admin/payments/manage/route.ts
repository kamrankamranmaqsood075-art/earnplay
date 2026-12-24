import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/auth';
import { getDB } from '@/lib/server/db';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime='edge';

const allowed=['jazzcash','easypaisa','sadapay','upaisa','bank_iban'];
const clean=(v:unknown,n=160)=>typeof v==='string'?v.trim().slice(0,n):'';
async function audit(db:any,adminId:string,action:string,type:string,id:string,details:unknown){
 await db.prepare('INSERT INTO admin_audit_logs(id,admin_user_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?)')
 .bind(crypto.randomUUID(),adminId,action,type,id,JSON.stringify(details)).run();
}

export async function GET(){
 const admin=await requireAdmin();if(!admin)return NextResponse.json({error:'Admin access required.'},{status:403});
 const db=await getDB();
 const [settings,methods,payouts,deposits,withdrawals]=await Promise.all([
  db.prepare('SELECT * FROM payment_settings WHERE id=1').first(),
  db.prepare('SELECT * FROM payment_methods ORDER BY created_at DESC').all(),
  db.prepare('SELECT * FROM payout_accounts ORDER BY created_at DESC').all(),
  db.prepare(`SELECT d.*,u.email,m.display_name AS payment_method_name FROM deposit_requests d JOIN users u ON u.id=d.user_id JOIN payment_methods m ON m.id=d.payment_method_id WHERE d.status='pending' ORDER BY d.created_at ASC LIMIT 100`).all(),
  db.prepare(`SELECT w.*,u.email FROM withdrawal_requests w JOIN users u ON u.id=w.user_id WHERE w.status IN ('pending','approved') AND w.funding_source='sponsor_ad_revenue' ORDER BY w.created_at ASC LIMIT 100`).all()
 ]);
 return NextResponse.json({settings,methods:methods.results||[],payoutAccounts:payouts.results||[],deposits:deposits.results||[],withdrawals:withdrawals.results||[]});
}

export async function POST(req:Request){
 const originError=rejectCrossOrigin(req);if(originError)return originError;
 const admin=await requireAdmin();if(!admin)return NextResponse.json({error:'Admin access required.'},{status:403});
 if(!await rateLimit(req,'admin-payment-config',admin.id,60,3600))return NextResponse.json({error:'Too many requests.'},{status:429});
 let b:any;try{b=await req.json();}catch{return NextResponse.json({error:'Invalid request.'},{status:400});}
 const db=await getDB(),action=clean(b.action,40);
 try{
  if(action==='save_settings'){
   const minD=Number(b.minDepositPkr),maxD=Number(b.maxDepositPkr),minW=Number(b.minWithdrawalPkr),maxW=Number(b.maxWithdrawalPkr);
   if(![minD,maxD,minW,maxW].every(Number.isSafeInteger)||minD<0||maxD<minD||minW<0||maxW<minW)return NextResponse.json({error:'Enter valid payment limits.'},{status:400});
   const manual=b.manualPaymentsEnabled?1:0,deposits=b.depositsEnabled?1:0,withdrawals=b.withdrawalsEnabled?1:0;
   await db.prepare(`UPDATE payment_settings SET manual_payments_enabled=?,deposits_enabled=?,withdrawals_enabled=?,
    min_deposit_pkr=?,max_deposit_pkr=?,min_withdrawal_pkr=?,max_withdrawal_pkr=?,updated_at=CURRENT_TIMESTAMP WHERE id=1`)
    .bind(manual,deposits,withdrawals,minD,maxD,minW,maxW).run();
   await audit(db,admin.id,'update_payment_settings','payment_settings','1',{manual,deposits,withdrawals,minD,maxD,minW,maxW});
   return NextResponse.json({ok:true});
  }
  if(action==='save_method'||action==='save_payout'){
   const id=clean(b.id,80),type=clean(b.methodType,30),display=clean(b.displayName,120),title=clean(b.accountTitle,120),identifier=clean(b.accountIdentifier,160),instructions=clean(b.instructions,500);
   if(!/^[a-zA-Z0-9_-]{3,80}$/.test(id)||!allowed.includes(type)||!display||!title||!identifier)return NextResponse.json({error:'Enter a valid ID, method, display name, account title and account number/IBAN.'},{status:400});
   if(action==='save_method'){
    await db.prepare(`INSERT INTO payment_methods(id,method_type,display_name,account_title,account_identifier,instructions,enabled)
      VALUES(?,?,?,?,?,?,0) ON CONFLICT(id) DO UPDATE SET method_type=excluded.method_type,display_name=excluded.display_name,
      account_title=excluded.account_title,account_identifier=excluded.account_identifier,instructions=excluded.instructions,updated_at=CURRENT_TIMESTAMP`)
      .bind(id,type,display,title,identifier,instructions).run();
   }else{
    await db.prepare(`INSERT INTO payout_accounts(id,method_type,display_name,account_title,account_identifier,enabled)
      VALUES(?,?,?,?,?,0) ON CONFLICT(id) DO UPDATE SET method_type=excluded.method_type,display_name=excluded.display_name,
      account_title=excluded.account_title,account_identifier=excluded.account_identifier,updated_at=CURRENT_TIMESTAMP`)
      .bind(id,type,display,title,identifier).run();
   }
   await audit(db,admin.id,action,'payment_account',id,{type,display,title,identifier});
   return NextResponse.json({ok:true});
  }
  if(action==='toggle_method'||action==='toggle_payout'){
   const id=clean(b.id,80),enabled=b.enabled?1:0;
   if(!/^[a-zA-Z0-9_-]{3,80}$/.test(id))return NextResponse.json({error:'Valid account ID is required.'},{status:400});
   const table=action==='toggle_method'?'payment_methods':'payout_accounts';
   const r=await db.prepare(`UPDATE ${table} SET enabled=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(enabled,id).run();
   if(!r.meta?.changes)return NextResponse.json({error:'Payment account not found.'},{status:404});
   await audit(db,admin.id,action,table,id,{enabled:!!enabled});
   return NextResponse.json({ok:true});
  }
  return NextResponse.json({error:'Unsupported payment admin action.'},{status:400});
 }catch{
  return NextResponse.json({error:'Could not save settings. Check the values and database migration status.'},{status:409});
 }
}
