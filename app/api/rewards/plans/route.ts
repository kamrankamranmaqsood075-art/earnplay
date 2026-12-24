import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/server/auth';
import { getDB } from '@/lib/server/db';
export const runtime = 'edge';

export async function GET() {
  const user=await currentUser();
  if(!user)return NextResponse.json({error:'Sign in required.'},{status:401});
  const db=await getDB();
  const plans=await db.prepare(`
    SELECT p.id,p.name,p.price_pkr,p.daily_view_limit,p.reward_per_view_pkr,
      p.timer_seconds,p.duration_days,rp.remaining_pkr,rp.enabled AS pool_enabled
    FROM reward_plans p JOIN reward_pools rp ON rp.id=p.reward_pool_id
    WHERE p.enabled=1
    ORDER BY p.price_pkr ASC,p.name ASC
  `).all<any>();
  const active=await db.prepare(`
    SELECT s.plan_id FROM user_subscriptions s
    WHERE s.user_id=? AND s.status='active' AND s.starts_at<=CURRENT_TIMESTAMP
      AND (s.ends_at IS NULL OR s.ends_at>CURRENT_TIMESTAMP)
    ORDER BY s.created_at DESC LIMIT 1
  `).bind(user.id).first<any>();
  const results=(plans.results||[]).map((p:any)=>({
    id:p.id,name:p.name,pricePkr:p.price_pkr,dailyAdCount:p.daily_view_limit,
    rewardPerViewPkr:p.reward_per_view_pkr,
    potentialDailyRewardPkr:p.daily_view_limit*p.reward_per_view_pkr,
    timerSeconds:p.timer_seconds,durationDays:p.duration_days,poolAvailablePkr:p.remaining_pkr,
    poolEnabled:!!p.pool_enabled,active:p.id===active?.plan_id
  }));
  return NextResponse.json({plans:results});
}
