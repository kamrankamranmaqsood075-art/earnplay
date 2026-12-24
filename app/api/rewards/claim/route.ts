import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/server/auth';
import { getDB } from '@/lib/server/db';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime = 'edge';

export async function POST(req: Request) {
  const originError=rejectCrossOrigin(req);if(originError)return originError;
  const user=await currentUser();if(!user)return NextResponse.json({error:'Sign in required.'},{status:401});
  if(!await rateLimit(req,'reward-claim',user.id,40,3600))return NextResponse.json({error:'Too many claims. Try later.'},{status:429});
  let body:any;try{body=await req.json();}catch{return NextResponse.json({error:'Invalid request.'},{status:400});}
  const sessionId=typeof body.sessionId==='string'?body.sessionId:'';
  if(!sessionId)return NextResponse.json({error:'Viewing session is required.'},{status:400});
  const db=await getDB(),now=Math.floor(Date.now()/1000);
  const session=await db.prepare(`
    SELECT s.id,s.pool_id,s.reward_pkr,s.claim_after,s.expires_at,s.status,
      p.daily_view_limit,p.enabled AS plan_enabled,rp.enabled AS pool_enabled
    FROM ad_view_sessions s JOIN reward_plans p ON p.id=s.plan_id
    JOIN reward_pools rp ON rp.id=s.pool_id
    JOIN user_subscriptions us ON us.id=s.subscription_id AND us.user_id=s.user_id
      AND us.plan_id=s.plan_id AND us.status='active' AND us.starts_at<=CURRENT_TIMESTAMP
      AND (us.ends_at IS NULL OR us.ends_at>CURRENT_TIMESTAMP)
    WHERE s.id=? AND s.user_id=? LIMIT 1
  `).bind(sessionId,user.id).first<any>();
  if(!session)return NextResponse.json({error:'Viewing session or active subscription not found.'},{status:404});
  if(session.status!=='started')return NextResponse.json({error:'This session has already been used or expired.'},{status:409});
  if(!session.plan_enabled||!session.pool_enabled)return NextResponse.json({error:'Daily Ad Rewards are currently unavailable.'},{status:403});
  if(now<session.claim_after)return NextResponse.json({error:'Viewing timer has not finished yet.'},{status:409});
  if(now>session.expires_at)return NextResponse.json({error:'Viewing session expired. Start a new one.'},{status:410});
  const dayStart=new Date();dayStart.setHours(0,0,0,0);
  const start=Math.floor(dayStart.getTime()/1000);
  const count=await db.prepare('SELECT COUNT(*) AS total FROM ad_reward_claims WHERE user_id=? AND claimed_at>=?')
    .bind(user.id,start).first<any>();
  if((count?.total??0)>=session.daily_view_limit)return NextResponse.json({error:'Daily reward limit reached.'},{status:409});
  const claimId=crypto.randomUUID();
  try {
    await db.prepare(`
      INSERT INTO ad_reward_claims(id,session_id,user_id,pool_id,amount_pkr,claimed_at)
      SELECT ?,s.id,s.user_id,s.pool_id,s.reward_pkr,?
      FROM ad_view_sessions s JOIN user_subscriptions us ON us.id=s.subscription_id
      WHERE s.id=? AND s.user_id=? AND s.status='started'
        AND us.status='active' AND us.starts_at<=CURRENT_TIMESTAMP
        AND (us.ends_at IS NULL OR us.ends_at>CURRENT_TIMESTAMP)
        AND s.claim_after<=? AND s.expires_at>=?
        AND (SELECT COUNT(*) FROM ad_reward_claims c WHERE c.user_id=s.user_id AND c.claimed_at>=?)<
          (SELECT daily_view_limit FROM reward_plans WHERE id=s.plan_id)
    `).bind(claimId,now,sessionId,user.id,now,now,start).run();
  } catch {
    return NextResponse.json({error:'Reward pool unavailable or this session has already been claimed.'},{status:409});
  }
  const credited=await db.prepare('SELECT id FROM ad_reward_claims WHERE id=? AND user_id=?').bind(claimId,user.id).first();
  if(!credited)return NextResponse.json({error:'Could not claim reward. Refresh and try again.'},{status:409});
  return NextResponse.json({ok:true,amountPkr:session.reward_pkr,message:'Daily Ad Reward credited to your wallet.'});
}
