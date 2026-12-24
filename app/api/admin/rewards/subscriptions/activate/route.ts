import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/auth';
import { getDB } from '@/lib/server/db';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime = 'edge';

// This is the post-payment activation hook. It must only be called after the
// operator has independently confirmed the plan purchase payment.
export async function POST(req: Request) {
  const originError=rejectCrossOrigin(req);if(originError)return originError;
  const admin=await requireAdmin();if(!admin)return NextResponse.json({error:'Admin access required.'},{status:403});
  if(!await rateLimit(req,'admin-reward-plan-activate',admin.id,30,3600))return NextResponse.json({error:'Too many requests.'},{status:429});
  let body:any;try{body=await req.json();}catch{return NextResponse.json({error:'Invalid request.'},{status:400});}
  const userId=typeof body.userId==='string'?body.userId:'';
  const planId=typeof body.planId==='string'?body.planId:'';
  const requestedEnd=typeof body.endsAt==='string'?body.endsAt:null;
  if(!userId||!planId)return NextResponse.json({error:'User and plan are required.'},{status:400});
  if(requestedEnd && (!Number.isFinite(Date.parse(requestedEnd)) || Date.parse(requestedEnd)<=Date.now()))return NextResponse.json({error:'A valid future end date is required.'},{status:400});
  const db=await getDB();
  const [user,plan]=await Promise.all([
    db.prepare("SELECT id FROM users WHERE id=? AND status='active' AND email_verified_at IS NOT NULL").bind(userId).first(),
    db.prepare("SELECT id,duration_days FROM reward_plans WHERE id=? AND enabled=1").bind(planId).first()
  ]);
  if(!user||!plan)return NextResponse.json({error:'Active verified user or enabled plan not found.'},{status:404});
  const durationDays=Number((plan as any).duration_days)||20;
  const endsAt=new Date(Date.now()+durationDays*86400*1000).toISOString();
  const id=crypto.randomUUID();
  await db.batch([
    db.prepare("UPDATE user_subscriptions SET status='expired' WHERE user_id=? AND status='active'").bind(userId),
    db.prepare("INSERT INTO user_subscriptions(id,user_id,plan_id,status,starts_at,ends_at,activated_by) VALUES(?,?,?,'active',CURRENT_TIMESTAMP,?,?)").bind(id,userId,planId,endsAt,admin.id),
    db.prepare("INSERT INTO admin_audit_logs(id,admin_user_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?,?)")
      .bind(crypto.randomUUID(),admin.id,'activate_reward_plan','user_subscription',id,JSON.stringify({userId,planId,endsAt,durationDays,activation:'manual_after_payment_verification'}))
  ]);
  return NextResponse.json({ok:true,subscriptionId:id,message:'Plan activated. Reward placements are now available if the pool and assigned ads are enabled.'},{status:201});
}
