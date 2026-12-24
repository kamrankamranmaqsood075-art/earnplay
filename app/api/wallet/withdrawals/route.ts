import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/server/auth';
import { getDB } from '@/lib/server/db';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime = 'edge';

export async function GET() {
  const user=await currentUser(); if(!user) return NextResponse.json({error:'Sign in required.'},{status:401});
  const db=await getDB();
  const rows=await db.prepare('SELECT id,method_type,beneficiary_title,beneficiary_identifier,amount_pkr,status,admin_note,payout_reference,created_at,paid_at FROM withdrawal_requests WHERE user_id=? ORDER BY created_at DESC LIMIT 50').bind(user.id).all();
  return NextResponse.json({requests:rows.results||[]});
}

export async function POST(req: Request) {
  const originError=rejectCrossOrigin(req); if(originError) return originError;
  const user=await currentUser(); if(!user) return NextResponse.json({error:'Sign in required.'},{status:401});
  if(!await rateLimit(req,'withdrawal-request',user.id,5,3600)) return NextResponse.json({error:'Too many requests. Try later.'},{status:429});
  let body:any; try{body=await req.json();}catch{return NextResponse.json({error:'Invalid request.'},{status:400});}
  const method=String(body.methodType||'');
  const title=typeof body.beneficiaryTitle==='string'?body.beneficiaryTitle.trim().slice(0,120):'';
  const identifier=typeof body.beneficiaryIdentifier==='string'?body.beneficiaryIdentifier.trim().slice(0,160):'';
  const amount=Number(body.amountPkr);
  if(!['jazzcash','easypaisa','sadapay','upaisa','bank_iban'].includes(method)||!title||!identifier||!Number.isSafeInteger(amount)) return NextResponse.json({error:'Enter valid payout details and amount.'},{status:400});
  const db=await getDB();
  const settings=await db.prepare('SELECT manual_payments_enabled,withdrawals_enabled,min_withdrawal_pkr,max_withdrawal_pkr FROM payment_settings WHERE id=1').first<any>();
  if(!settings||!settings.manual_payments_enabled||!settings.withdrawals_enabled) return NextResponse.json({error:'Withdrawals are currently unavailable.'},{status:403});
  if(amount<settings.min_withdrawal_pkr||amount>settings.max_withdrawal_pkr) return NextResponse.json({error:'Amount is outside the allowed limits.'},{status:400});
  const id=crypto.randomUUID();
  // Conditional INSERT reserves funds logically: pending/approved requests are deducted
  // from available balance in the same SQL statement, preventing concurrent overdraws.
  const result=await db.prepare(`INSERT INTO withdrawal_requests
    (id,user_id,method_type,beneficiary_title,beneficiary_identifier,amount_pkr,status)
    SELECT ?,?,?,?,?,?,'pending'
    WHERE ? <= (
      COALESCE((SELECT SUM(CASE WHEN direction='credit' THEN amount_pkr ELSE -amount_pkr END) FROM wallet_ledger WHERE user_id=?),0)
      - COALESCE((SELECT SUM(amount_pkr) FROM withdrawal_requests WHERE user_id=? AND status IN ('pending','approved')),0)
    )`).bind(id,user.id,method,title,identifier,amount,amount,user.id,user.id).run();
  if(!result.meta?.changes) return NextResponse.json({error:'Insufficient available wallet balance.'},{status:409});
  return NextResponse.json({ok:true,id,status:'pending',message:'Withdrawal request submitted. Funds are reserved pending review; no transfer has been sent.'},{status:201});
}
