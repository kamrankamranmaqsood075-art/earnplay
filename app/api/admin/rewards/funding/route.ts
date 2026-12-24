import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/auth';
import { getDB } from '@/lib/server/db';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime = 'edge';

// Record only sponsor revenue that the admin has independently confirmed as received.
export async function POST(req: Request) {
  const originError = rejectCrossOrigin(req); if (originError) return originError;
  const admin = await requireAdmin(); if (!admin) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  if (!await rateLimit(req, 'admin-sponsor-funding', admin.id, 20, 3600)) return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  let body: any; try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
  const poolId = typeof body.poolId === 'string' ? body.poolId.trim() : '';
  const sponsorName = typeof body.sponsorName === 'string' ? body.sponsorName.trim().slice(0, 160) : '';
  const receiptReference = typeof body.receiptReference === 'string' ? body.receiptReference.trim().slice(0, 160) : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';
  const amountPkr = Number(body.amountPkr);
  const receivedAt = typeof body.receivedAt === 'string' && Number.isFinite(Date.parse(body.receivedAt))
    ? new Date(body.receivedAt).toISOString() : '';
  if (!poolId || !sponsorName || !receiptReference || !receivedAt || !Number.isSafeInteger(amountPkr) || amountPkr <= 0) {
    return NextResponse.json({ error: 'Pool, sponsor, receipt reference, received date and a positive PKR amount are required.' }, { status: 400 });
  }
  const db = await getDB();
  const pool = await db.prepare('SELECT id FROM reward_pools WHERE id=?').bind(poolId).first();
  if (!pool) return NextResponse.json({ error: 'Reward pool not found.' }, { status: 404 });
  const id = crypto.randomUUID();
  try {
    await db.batch([
      db.prepare(`INSERT INTO sponsor_revenue_funding(id,pool_id,sponsor_name,receipt_reference,amount_pkr,received_at,verified_by,notes)
        VALUES(?,?,?,?,?,?,?,?)`).bind(id,poolId,sponsorName,receiptReference,amountPkr,receivedAt,admin.id,notes),
      db.prepare('INSERT INTO admin_audit_logs(id,admin_user_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?)')
        .bind(crypto.randomUUID(),admin.id,'record_sponsor_revenue','sponsor_revenue_funding',id,JSON.stringify({poolId,sponsorName,receiptReference,amountPkr,receivedAt}))
    ]);
  } catch {
    return NextResponse.json({ error: 'Funding could not be recorded. Check the receipt reference and pool.' }, { status: 409 });
  }
  return NextResponse.json({ ok: true, fundingId: id, amountPkr, message: 'Verified sponsor revenue added to the selected reward pool.' }, { status: 201 });
}
