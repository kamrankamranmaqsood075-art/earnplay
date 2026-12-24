-- Explicit service duration for sponsored-reward plans.
-- Plans remain disabled until an administrator configures and verifies sponsor funding.
ALTER TABLE reward_plans ADD COLUMN duration_days INTEGER NOT NULL DEFAULT 20
  CHECK(duration_days BETWEEN 1 AND 365);

-- Preconfigure the requested service-price tiers. They are deliberately disabled.
-- Daily view allowances scale with tier size; the PKR 1 per-view value is a
-- non-production placeholder that an admin must replace using actual sponsor terms.
INSERT OR IGNORE INTO reward_pools(id,name,total_funded_pkr,remaining_pkr,enabled)
VALUES('main_sponsor_pool','Main verified sponsor revenue pool',0,0,0);

INSERT OR IGNORE INTO reward_plans
(id,name,price_pkr,daily_view_limit,reward_per_view_pkr,timer_seconds,reward_pool_id,duration_days,enabled)
VALUES
('tier_200','Starter — PKR 200',200,1,1,30,'main_sponsor_pool',20,0),
('tier_500','Basic — PKR 500',500,3,1,30,'main_sponsor_pool',20,0),
('tier_1000','Standard — PKR 1,000',1000,5,1,30,'main_sponsor_pool',20,0),
('tier_3000','Plus — PKR 3,000',3000,15,1,30,'main_sponsor_pool',20,0),
('tier_5000','Pro — PKR 5,000',5000,25,1,30,'main_sponsor_pool',20,0),
('tier_8000','Premium — PKR 8,000',8000,40,1,30,'main_sponsor_pool',20,0),
('tier_10000','Elite — PKR 10,000',10000,50,1,30,'main_sponsor_pool',20,0);
