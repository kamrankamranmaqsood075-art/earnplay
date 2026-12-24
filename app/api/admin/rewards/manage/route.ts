import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/server/auth';
import { getDB } from '@/lib/server/db';
import { rateLimit, rejectCrossOrigin } from '@/lib/server/request-security';

export const runtime = 'edge';

const idPattern = /^[a-zA-Z0-9_-]{3,80}$/;
const text = (v: unknown, max = 160) => typeof v === 'string' ? v.trim().slice(0, max) : '';

async function audit(db: any, adminId: string, action: string, entity: string, id: string, details: unknown) {
  await db.prepare(`INSERT INTO admin_audit_logs(id,admin_user_id,action,entity_type,entity_id,details)
    VALUES(?,?,?,?,?,?)`).bind(crypto.randomUUID(), adminId, action, entity, id, JSON.stringify(details)).run();
}

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  const db = await getDB();
  const [pools, plans, ads, placements, funding] = await Promise.all([
    db.prepare('SELECT * FROM reward_pools ORDER BY created_at DESC').all(),
    db.prepare('SELECT * FROM reward_plans ORDER BY price_pkr ASC,name ASC').all(),
    db.prepare('SELECT * FROM sponsored_ads ORDER BY created_at DESC').all(),
    db.prepare('SELECT plan_id,ad_id FROM plan_ad_placements ORDER BY plan_id,ad_id').all(),
    db.prepare('SELECT id,pool_id,sponsor_name,receipt_reference,amount_pkr,received_at,verified_by,notes,created_at FROM sponsor_revenue_funding ORDER BY created_at DESC LIMIT 100').all()
  ]);
  return NextResponse.json({
    pools: pools.results || [], plans: plans.results || [], ads: ads.results || [],
    placements: placements.results || [], funding: funding.results || []
  });
}

export async function POST(req: Request) {
  const originError = rejectCrossOrigin(req);
  if (originError) return originError;
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  if (!await rateLimit(req, 'admin-reward-config', admin.id, 60, 3600)) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }
  let body: any;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const db = await getDB();
  const action = text(body.action, 40);

  try {
    if (action === 'save_pool') {
      const id = text(body.id, 80), name = text(body.name, 120);
      if (!idPattern.test(id) || !name) return NextResponse.json({ error: 'Valid pool ID and name are required.' }, { status: 400 });
      const existing = await db.prepare('SELECT id FROM reward_pools WHERE id=?').bind(id).first();
      if (existing) {
        await db.prepare('UPDATE reward_pools SET name=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(name, id).run();
      } else {
        await db.prepare('INSERT INTO reward_pools(id,name,enabled) VALUES(?,?,0)').bind(id, name).run();
      }
      await audit(db, admin.id, 'save_reward_pool', 'reward_pool', id, { name });
      return NextResponse.json({ ok: true });
    }

    if (action === 'toggle_pool') {
      const id = text(body.id, 80), enabled = body.enabled === true ? 1 : 0;
      if (!idPattern.test(id)) return NextResponse.json({ error: 'Valid pool ID is required.' }, { status: 400 });
      const result = await db.prepare(`UPDATE reward_pools SET enabled=?,updated_at=CURRENT_TIMESTAMP
        WHERE id=? AND (?=0 OR remaining_pkr>0)`).bind(enabled, id, enabled).run();
      if (!result.meta?.changes) return NextResponse.json({ error: 'Pool not found or has no verified sponsor funds.' }, { status: 409 });
      await audit(db, admin.id, 'toggle_reward_pool', 'reward_pool', id, { enabled: !!enabled });
      return NextResponse.json({ ok: true });
    }

    if (action === 'save_plan') {
      const id = text(body.id, 80), name = text(body.name, 120), poolId = text(body.rewardPoolId, 80);
      const price = Number(body.pricePkr), daily = Number(body.dailyViewLimit);
      const reward = Number(body.rewardPerViewPkr), timer = Number(body.timerSeconds), duration = Number(body.durationDays);
      if (!idPattern.test(id) || !name || !idPattern.test(poolId) ||
        !Number.isSafeInteger(price) || price < 0 ||
        !Number.isSafeInteger(daily) || daily < 1 || daily > 500 ||
        !Number.isSafeInteger(reward) || reward < 1 || reward > 100000 ||
        !Number.isSafeInteger(timer) || timer < 5 || timer > 3600 ||
        !Number.isSafeInteger(duration) || duration < 1 || duration > 365) {
        return NextResponse.json({ error: 'Check plan ID, name, pool, price, daily views, reward, timer and duration.' }, { status: 400 });
      }
      const pool = await db.prepare('SELECT id FROM reward_pools WHERE id=?').bind(poolId).first();
      if (!pool) return NextResponse.json({ error: 'Select an existing sponsor pool.' }, { status: 400 });
      const activeUse = await db.prepare(`SELECT COUNT(*) AS total FROM user_subscriptions
        WHERE plan_id=? AND status='active' AND starts_at<=CURRENT_TIMESTAMP
          AND (ends_at IS NULL OR ends_at>CURRENT_TIMESTAMP)`).bind(id).first<any>();
      if (activeUse?.total > 0) {
        return NextResponse.json({ error: 'This plan has active subscribers. Create a new plan ID for changed terms so existing users keep their agreed plan.' }, { status: 409 });
      }
      await db.prepare(`INSERT INTO reward_plans(id,name,price_pkr,daily_view_limit,reward_per_view_pkr,timer_seconds,reward_pool_id,duration_days,enabled)
        VALUES(?,?,?,?,?,?,?,?,0)
        ON CONFLICT(id) DO UPDATE SET name=excluded.name,price_pkr=excluded.price_pkr,
        daily_view_limit=excluded.daily_view_limit,reward_per_view_pkr=excluded.reward_per_view_pkr,
        timer_seconds=excluded.timer_seconds,reward_pool_id=excluded.reward_pool_id,
        duration_days=excluded.duration_days,updated_at=CURRENT_TIMESTAMP`)
        .bind(id,name,price,daily,reward,timer,poolId,duration).run();
      await audit(db, admin.id, 'save_reward_plan', 'reward_plan', id, { name, price, daily, reward, timer, poolId, duration });
      return NextResponse.json({ ok: true });
    }

    if (action === 'toggle_plan') {
      const id = text(body.id, 80), enabled = body.enabled === true ? 1 : 0;
      if (!idPattern.test(id)) return NextResponse.json({ error: 'Valid plan ID is required.' }, { status: 400 });
      const result = await db.prepare(`UPDATE reward_plans SET enabled=?,updated_at=CURRENT_TIMESTAMP
        WHERE id=? AND (?=0 OR (EXISTS(SELECT 1 FROM reward_pools p WHERE p.id=reward_plans.reward_pool_id AND p.enabled=1 AND p.remaining_pkr>0) AND EXISTS(SELECT 1 FROM plan_ad_placements pa JOIN sponsored_ads a ON a.id=pa.ad_id WHERE pa.plan_id=reward_plans.id AND a.enabled=1)))`)
        .bind(enabled,id,enabled).run();
      if (!result.meta?.changes) return NextResponse.json({ error: 'Plan not found or its sponsor pool is not enabled and funded.' }, { status: 409 });
      await audit(db, admin.id, 'toggle_reward_plan', 'reward_plan', id, { enabled: !!enabled });
      return NextResponse.json({ ok: true });
    }

    if (action === 'save_ad') {
      const id=text(body.id,80), title=text(body.title,160), description=text(body.description,1000);
      const imageUrl=text(body.imageUrl,1000), destinationUrl=text(body.destinationUrl,1000), placementKey=text(body.placementKey,80)||'reward-feed';
      if (!idPattern.test(id) || !title) return NextResponse.json({ error: 'Valid ad ID and title are required.' }, { status: 400 });
      for (const value of [imageUrl,destinationUrl]) {
        if (value && (!/^https:\/\//i.test(value))) return NextResponse.json({ error: 'Ad image and destination URLs must use HTTPS.' }, { status: 400 });
      }
      await db.prepare(`INSERT INTO sponsored_ads(id,title,description,image_url,destination_url,placement_key,enabled)
        VALUES(?,?,?,?,?,?,0) ON CONFLICT(id) DO UPDATE SET title=excluded.title,
        description=excluded.description,image_url=excluded.image_url,destination_url=excluded.destination_url,
        placement_key=excluded.placement_key,updated_at=CURRENT_TIMESTAMP`)
        .bind(id,title,description,imageUrl,destinationUrl,placementKey).run();
      await audit(db, admin.id, 'save_sponsored_ad', 'sponsored_ad', id, { title, placementKey });
      return NextResponse.json({ ok: true });
    }

    if (action === 'toggle_ad') {
      const id=text(body.id,80), enabled=body.enabled===true?1:0;
      if (!idPattern.test(id)) return NextResponse.json({ error: 'Valid ad ID is required.' }, { status: 400 });
      const result=await db.prepare('UPDATE sponsored_ads SET enabled=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(enabled,id).run();
      if (!result.meta?.changes) return NextResponse.json({ error: 'Ad not found.' }, { status: 404 });
      await audit(db,admin.id,'toggle_sponsored_ad','sponsored_ad',id,{enabled:!!enabled});
      return NextResponse.json({ok:true});
    }

    if (action === 'assign_ad' || action === 'unassign_ad') {
      const planId=text(body.planId,80), adId=text(body.adId,80);
      if (!idPattern.test(planId)||!idPattern.test(adId)) return NextResponse.json({error:'Valid plan and ad are required.'},{status:400});
      if (action==='assign_ad') {
        await db.prepare('INSERT OR IGNORE INTO plan_ad_placements(plan_id,ad_id) VALUES(?,?)').bind(planId,adId).run();
      } else {
        await db.prepare('DELETE FROM plan_ad_placements WHERE plan_id=? AND ad_id=?').bind(planId,adId).run();
      }
      await audit(db,admin.id,action,'plan_ad_placement',planId+':'+adId,{planId,adId});
      return NextResponse.json({ok:true});
    }

    return NextResponse.json({ error: 'Unsupported admin action.' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: 'Could not save this setting. Check the values and database migration status.' }, { status: 409 });
  }
}
