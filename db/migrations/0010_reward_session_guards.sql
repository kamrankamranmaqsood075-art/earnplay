-- Database-level validation for reward viewing sessions.
-- Prevents parallel active sessions and rejects sessions detached from a live
-- subscription, enabled sponsored placement, or funded reward pool.
CREATE TRIGGER IF NOT EXISTS reward_view_session_guard
BEFORE INSERT ON ad_view_sessions
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1
    FROM user_subscriptions us
    JOIN reward_plans p ON p.id=us.plan_id
    JOIN reward_pools rp ON rp.id=p.reward_pool_id
    JOIN sponsored_ads a ON a.id=NEW.ad_id
    JOIN plan_ad_placements pa ON pa.plan_id=p.id AND pa.ad_id=a.id
    WHERE us.id=NEW.subscription_id
      AND us.user_id=NEW.user_id
      AND us.plan_id=NEW.plan_id
      AND us.status='active'
      AND us.starts_at<=CURRENT_TIMESTAMP
      AND (us.ends_at IS NULL OR us.ends_at>CURRENT_TIMESTAMP)
      AND p.enabled=1
      AND p.reward_pool_id=NEW.pool_id
      AND p.reward_per_view_pkr=NEW.reward_pkr
      AND rp.enabled=1
      AND rp.remaining_pkr>=NEW.reward_pkr
      AND a.enabled=1
      AND (a.starts_at IS NULL OR a.starts_at<=CURRENT_TIMESTAMP)
      AND (a.ends_at IS NULL OR a.ends_at>CURRENT_TIMESTAMP)
      AND NEW.claim_after>=NEW.started_at+p.timer_seconds
      AND NEW.expires_at>NEW.claim_after
  ) THEN RAISE(ABORT, 'reward session is not backed by an active plan, ad and funded pool') END;

  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM ad_view_sessions
    WHERE user_id=NEW.user_id AND status='started' AND expires_at>NEW.started_at
  ) THEN RAISE(ABORT, 'user already has an active reward session') END;
END;

CREATE TRIGGER IF NOT EXISTS reward_claim_eligibility_guard
BEFORE INSERT ON ad_reward_claims
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1
    FROM ad_view_sessions s
    JOIN user_subscriptions us ON us.id=s.subscription_id
      AND us.user_id=s.user_id AND us.plan_id=s.plan_id
    JOIN reward_plans p ON p.id=s.plan_id
    JOIN reward_pools rp ON rp.id=s.pool_id
    WHERE s.id=NEW.session_id
      AND s.user_id=NEW.user_id
      AND s.pool_id=NEW.pool_id
      AND s.reward_pkr=NEW.amount_pkr
      AND s.status='started'
      AND s.claim_after<=NEW.claimed_at
      AND s.expires_at>=NEW.claimed_at
      AND us.status='active'
      AND us.starts_at<=CURRENT_TIMESTAMP
      AND (us.ends_at IS NULL OR us.ends_at>CURRENT_TIMESTAMP)
      AND p.enabled=1
      AND rp.enabled=1
      AND rp.remaining_pkr>=NEW.amount_pkr
      AND (SELECT COUNT(*) FROM ad_reward_claims prior
           WHERE prior.user_id=s.user_id
             AND prior.claimed_at>=CAST(strftime('%s',date(NEW.claimed_at,'unixepoch','+5 hours')||' 00:00:00','-5 hours') AS INTEGER))
          < p.daily_view_limit
  ) THEN RAISE(ABORT, 'reward claim failed eligibility checks') END;
END;
