import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/server/auth';
import { getDB } from '@/lib/server/db';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime = 'edge';

export async function GET() {
  const user = await currentUser(); if (!user) return NextResponse.json({error:'Sign in required.'},{status:401});
  const db = await getDB();
  const rows = await db.prepare('SELECT id,payment_method_id,amount_pkr,transaction_reference,status,admin_note,created_at FROM deposit_requests WHERE user_id=? ORDER BY created_at DESC LIMIT 50').bind(user.id).all();
  return NextResponse.json({requests:rows.results || []});
}

export async function POST(req: Request) {
  const originError = rejectCrossOrigin(req); if (originError) return originError;
  const user = await currentUser(); if (!user) return NextResponse.json({error:'Sign in required.'},{status:401});
  if (!await rateLimit(req,'deposit-request',user.id,5,3600)) return NextResponse.json({error:'Too many requests. Try later.'},{status:429});
  let body:any; try { body=await req.json(); } catch { return NextResponse.json({error:'Invalid request.'},{status:400}); }
  const methodId = typeof body.methodId==='string' ? body.methodId : '';
  const reference = typeof body.transactionReference==='string' ? body.transactionReference.trim() : '';
  const senderHint = typeof body.senderAccountHint==='string' ? body.senderAccountHint.trim().slice(0,80) : '';
  const amount = Number(body.amountPkr);
  if (!methodId || !Number.isSafeInteger(amount) || !reference || reference.length>120) return NextResponse.json({error:'Enter a valid amount, payment method and transaction reference.'},{status:400});
  const db=await getDB();
  const settings=await db.prepare('SELECT manual_payments_enabled,deposits_enabled,min_deposit_pkr,max_deposit_pkr FROM payment_settings WHERE id=1').first<any>();
  if (!settings || !settings.manual_payments_enabled || !settings.deposits_enabled) return NextResponse.json({error:'Deposits are currently unavailable.'},{status:403});
  if (amount<settings.min_deposit_pkr || amount>settings.max_deposit_pkr) return NextResponse.json({error:'Amount is outside the allowed limits.'},{status:400});
  const method=await db.prepare('SELECT id FROM payment_methods WHERE id=? AND enabled=1').bind(methodId).first();
  if (!method) return NextResponse.json({error:'Selected payment method is unavailable.'},{status:400});
  const id=crypto.randomUUID();
  try {
    await db.prepare('INSERT INTO deposit_requests(id,user_id,payment_method_id,amount_pkr,sender_account_hint,transaction_reference) VALUES(?,?,?,?,?,?)')
      .bind(id,user.id,methodId,amount,senderHint,reference).run();
  } catch (e:any) {
    if (String(e?.message||'').toLowerCase().includes('unique')) return NextResponse.json({error:'This transaction reference has already been submitted.'},{status:409});
    throw e;
  }
  return NextResponse.json({ok:true,id,status:'pending',message:'Request submitted for manual verification. Your wallet has not been credited.'},{status:201});
}
