-- Sponsored reward pools are separate from third-party ad networks.
-- All amounts are PKR integer units. Nothing is funded or enabled by default.
CREATE TABLE IF NOT EXISTS reward_pools (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  total_funded_pkr INTEGER NOT NULL DEFAULT 0 CHECK(total_funded_pkr >= 0),
  remaining_pkr INTEGER NOT NULL DEFAULT 0 CHECK(remaining_pkr >= 0 AND remaining_pkr <= total_funded_pkr),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS reward_plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  daily_view_limit INTEGER NOT NULL CHECK(daily_view_limit BETWEEN 0 AND 500),
  reward_per_view_pkr INTEGER NOT NULL CHECK(reward_per_view_pkr BETWEEN 1 AND 100000),
  timer_seconds INTEGER NOT NULL CHECK(timer_seconds BETWEEN 5 AND 3600),
  reward_pool_id TEXT NOT NULL REFERENCES reward_pools(id),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sponsored_ads (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  destination_url TEXT NOT NULL DEFAULT '',
  placement_key TEXT NOT NULL DEFAULT 'reward-feed',
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  starts_at TEXT,
  ends_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS plan_ad_placements (
  plan_id TEXT NOT NULL REFERENCES reward_plans(id) ON DELETE CASCADE,
  ad_id TEXT NOT NULL REFERENCES sponsored_ads(id) ON DELETE CASCADE,
  PRIMARY KEY(plan_id, ad_id)
);
CREATE TABLE IF NOT EXISTS user_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  plan_id TEXT NOT NULL REFERENCES reward_plans(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','expired','cancelled')),
  starts_at TEXT,
  ends_at TEXT,
  activated_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS user_subscriptions_active ON user_subscriptions(user_id,status,ends_at);
CREATE TABLE IF NOT EXISTS ad_view_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  plan_id TEXT NOT NULL REFERENCES reward_plans(id),
  ad_id TEXT NOT NULL REFERENCES sponsored_ads(id),
  pool_id TEXT NOT NULL REFERENCES reward_pools(id),
  reward_pkr INTEGER NOT NULL CHECK(reward_pkr >= 0),
  started_at INTEGER NOT NULL,
  claim_after INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'started' CHECK(status IN ('started','claimed','expired')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ad_view_sessions_user_started ON ad_view_sessions(user_id,status,started_at DESC);
CREATE TABLE IF NOT EXISTS ad_reward_claims (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL UNIQUE REFERENCES ad_view_sessions(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  pool_id TEXT NOT NULL REFERENCES reward_pools(id),
  amount_pkr INTEGER NOT NULL CHECK(amount_pkr > 0),
  claimed_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ad_reward_claims_user_time ON ad_reward_claims(user_id,claimed_at DESC);

-- The claim insert is the single idempotent accounting event. Triggers atomically
-- debit the dedicated pool and credit the existing wallet ledger.
CREATE TRIGGER IF NOT EXISTS ad_reward_claim_pool_guard
BEFORE INSERT ON ad_reward_claims
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM reward_pools WHERE id=NEW.pool_id AND enabled=1 AND remaining_pkr>=NEW.amount_pkr
  ) THEN RAISE(ABORT, 'reward pool exhausted or disabled') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM ad_view_sessions s
    WHERE s.id=NEW.session_id AND s.user_id=NEW.user_id AND s.pool_id=NEW.pool_id
      AND s.reward_pkr=NEW.amount_pkr AND s.status='started'
  ) THEN RAISE(ABORT, 'invalid reward session') END;
END;
CREATE TRIGGER IF NOT EXISTS ad_reward_claim_accounting
AFTER INSERT ON ad_reward_claims
BEGIN
  UPDATE reward_pools SET remaining_pkr=remaining_pkr-NEW.amount_pkr, updated_at=CURRENT_TIMESTAMP
  WHERE id=NEW.pool_id;
  UPDATE ad_view_sessions SET status='claimed' WHERE id=NEW.session_id AND status='started';
  INSERT INTO wallet_ledger(id,user_id,request_type,request_id,direction,amount_pkr,description)
  VALUES('adreward_'||NEW.id,NEW.user_id,'adjustment','ad_reward:'||NEW.session_id,'credit',NEW.amount_pkr,'Sponsored ad-view reward');
END;
