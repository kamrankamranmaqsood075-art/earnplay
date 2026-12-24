import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/server/auth';
import { getDB } from '@/lib/server/db';
export const runtime = 'edge';

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const db = await getDB();
  const subscription = await db.prepare(`
    SELECT s.id AS subscription_id, p.id AS plan_id, p.name AS plan_name,
      p.price_pkr,p.daily_view_limit,p.reward_per_view_pkr,p.timer_seconds,p.duration_days,p.reward_pool_id,
      rp.remaining_pkr,rp.enabled AS pool_enabled
    FROM user_subscriptions s
    JOIN reward_plans p ON p.id=s.plan_id AND p.enabled=1
    JOIN reward_pools rp ON rp.id=p.reward_pool_id
    WHERE s.user_id=? AND s.status='active'
      AND (s.ends_at IS NULL OR s.ends_at > CURRENT_TIMESTAMP)
      AND s.starts_at <= CURRENT_TIMESTAMP
    ORDER BY s.created_at DESC LIMIT 1
  `).bind(user.id).first<any>();
  if (!subscription) return NextResponse.json({ activePlan: null, ads: [] });
  const dayStart = new Date(); dayStart.setHours(0,0,0,0);
  const start = Math.floor(dayStart.getTime()/1000);
  const count = await db.prepare("SELECT COUNT(*) AS total FROM ad_reward_claims WHERE user_id=? AND claimed_at>=?")
    .bind(user.id,start).first<any>();
  const ads = await db.prepare(`
    SELECT a.id,a.title,a.description,a.image_url,a.destination_url,a.placement_key
    FROM sponsored_ads a JOIN plan_ad_placements pa ON pa.ad_id=a.id
    WHERE pa.plan_id=? AND a.enabled=1
      AND (a.starts_at IS NULL OR a.starts_at<=CURRENT_TIMESTAMP)
      AND (a.ends_at IS NULL OR a.ends_at>CURRENT_TIMESTAMP)
    ORDER BY a.created_at DESC LIMIT 30
  `).bind(subscription.plan_id).all();
  return NextResponse.json({
    activePlan: { id: subscription.plan_id, name: subscription.plan_name,
      pricePkr:subscription.price_pkr,dailyLimit: subscription.daily_view_limit,
      rewardPerViewPkr: subscription.reward_per_view_pkr,
      potentialDailyRewardPkr:subscription.daily_view_limit*subscription.reward_per_view_pkr,
      timerSeconds: subscription.timer_seconds, durationDays: subscription.duration_days, poolAvailablePkr: subscription.remaining_pkr,
      poolEnabled: !!subscription.pool_enabled, claimedToday: count?.total ?? 0 },
    ads: ads.results || []
  });
}
