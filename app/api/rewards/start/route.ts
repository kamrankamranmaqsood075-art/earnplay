import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/server/auth';
import { getDB } from '@/lib/server/db';
import { pakistanDayStartUnix } from '@/lib/server/time';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';
export const runtime = 'edge';

export async function POST(req: Request) {
  const originError = rejectCrossOrigin(req); if (originError) return originError;
  const user = await currentUser(); if (!user) return NextResponse.json({error:'Sign in required.'},{status:401});
  if (!await rateLimit(req,'reward-view-start',user.id,30,3600)) return NextResponse.json({error:'Too many attempts. Try later.'},{status:429});
  let body:any; try { body=await req.json(); } catch { return NextResponse.json({error:'Invalid request.'},{status:400}); }
  const adId=typeof body.adId==='string'?body.adId:'';
  if (!adId) return NextResponse.json({error:'Choose a sponsored placement.'},{status:400});
  const db=await getDB(), now=Math.floor(Date.now()/1000);
  const sub=await db.prepare(`
    SELECT s.id AS subscription_id,p.id AS plan_id,p.daily_view_limit,p.reward_per_view_pkr,
      p.timer_seconds,p.reward_pool_id,rp.enabled AS pool_enabled,rp.remaining_pkr
    FROM user_subscriptions s JOIN reward_plans p ON p.id=s.plan_id
    JOIN reward_pools rp ON rp.id=p.reward_pool_id
    WHERE s.user_id=? AND s.status='active' AND p.enabled=1
      AND s.starts_at<=CURRENT_TIMESTAMP AND (s.ends_at IS NULL OR s.ends_at>CURRENT_TIMESTAMP)
    ORDER BY s.created_at DESC LIMIT 1
  `).bind(user.id).first<any>();
  if(!sub) return NextResponse.json({error:'An active eligible plan is required.'},{status:403});
  if(!sub.pool_enabled || sub.remaining_pkr<sub.reward_per_view_pkr) return NextResponse.json({error:'Daily Ad Rewards are temporarily unavailable.'},{status:409});
  const ad=await db.prepare(`
    SELECT a.id FROM sponsored_ads a JOIN plan_ad_placements pa ON pa.ad_id=a.id
    WHERE a.id=? AND pa.plan_id=? AND a.enabled=1
      AND (a.starts_at IS NULL OR a.starts_at<=CURRENT_TIMESTAMP)
      AND (a.ends_at IS NULL OR a.ends_at>CURRENT_TIMESTAMP)
  `).bind(adId,sub.plan_id).first();
  if(!ad) return NextResponse.json({error:'This placement is not available on your plan.'},{status:404});
  const dayStart = pakistanDayStartUnix();
  const claimed=await db.prepare('SELECT COUNT(*) AS total FROM ad_reward_claims WHERE user_id=? AND claimed_at>=?')
    .bind(user.id,dayStart).first<any>();
  if((claimed?.total??0)>=sub.daily_view_limit) return NextResponse.json({error:'You have reached your daily reward limit.'},{status:409});
  const active=await db.prepare("SELECT id FROM ad_view_sessions WHERE user_id=? AND status='started' AND expires_at>? LIMIT 1").bind(user.id,now).first();
  if(active) return NextResponse.json({error:'Finish or let your current viewing session expire first.'},{status:409});
  const id=crypto.randomUUID(), claimAfter=now+sub.timer_seconds, expires=claimAfter+900;
  await db.prepare(`
    INSERT INTO ad_view_sessions(id,user_id,plan_id,ad_id,pool_id,subscription_id,reward_pkr,started_at,claim_after,expires_at)
    VALUES(?,?,?,?,?,?,?,?,?,?)
  `).bind(id,user.id,sub.plan_id,adId,sub.reward_pool_id,sub.subscription_id,sub.reward_per_view_pkr,now,claimAfter,expires).run();
  const details=await db.prepare('SELECT id,title,description,image_url,destination_url,placement_key FROM sponsored_ads WHERE id=?').bind(adId).first();
  return NextResponse.json({sessionId:id,ad:details,rewardPkr:sub.reward_per_view_pkr,claimAfter,expiresAt:expires,timerSeconds:sub.timer_seconds});
}
