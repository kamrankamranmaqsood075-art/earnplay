-- Sponsor-revenue-only reward funding and withdrawal eligibility.
-- Every reward-pool increase must be backed by an admin-verified sponsor receipt.
ALTER TABLE wallet_ledger ADD COLUMN funding_source TEXT NOT NULL DEFAULT 'non_sponsor'
  CHECK(funding_source IN ('non_sponsor','sponsor_ad_revenue'));
ALTER TABLE withdrawal_requests ADD COLUMN funding_source TEXT NOT NULL DEFAULT 'non_sponsor'
  CHECK(funding_source IN ('non_sponsor','sponsor_ad_revenue'));
ALTER TABLE ad_view_sessions ADD COLUMN subscription_id TEXT REFERENCES user_subscriptions(id);

CREATE TABLE IF NOT EXISTS sponsor_revenue_funding (
  id TEXT PRIMARY KEY,
  pool_id TEXT NOT NULL REFERENCES reward_pools(id),
  sponsor_name TEXT NOT NULL,
  receipt_reference TEXT NOT NULL,
  amount_pkr INTEGER NOT NULL CHECK(amount_pkr > 0),
  received_at TEXT NOT NULL,
  verified_by TEXT NOT NULL REFERENCES users(id),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(sponsor_name, receipt_reference)
);

CREATE TRIGGER IF NOT EXISTS sponsor_revenue_funding_apply
AFTER INSERT ON sponsor_revenue_funding
BEGIN
  UPDATE reward_pools
  SET total_funded_pkr=total_funded_pkr+NEW.amount_pkr,
      remaining_pkr=remaining_pkr+NEW.amount_pkr,
      updated_at=CURRENT_TIMESTAMP
  WHERE id=NEW.pool_id;
END;

DROP TRIGGER IF EXISTS ad_reward_claim_accounting;
CREATE TRIGGER ad_reward_claim_accounting
AFTER INSERT ON ad_reward_claims
BEGIN
  UPDATE reward_pools SET remaining_pkr=remaining_pkr-NEW.amount_pkr, updated_at=CURRENT_TIMESTAMP
  WHERE id=NEW.pool_id AND enabled=1 AND remaining_pkr>=NEW.amount_pkr;
  UPDATE ad_view_sessions SET status='claimed' WHERE id=NEW.session_id AND status='started';
  INSERT INTO wallet_ledger(id,user_id,request_type,request_id,direction,amount_pkr,description,funding_source)
  VALUES('adreward_'||NEW.id,NEW.user_id,'adjustment','ad_reward:'||NEW.session_id,'credit',NEW.amount_pkr,'Daily Ad Reward','sponsor_ad_revenue');
END;
