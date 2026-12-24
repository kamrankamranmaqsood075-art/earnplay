-- Explicit service duration for sponsored-reward plans.
-- Plans remain disabled until an administrator configures and verifies sponsor funding.
ALTER TABLE reward_plans ADD COLUMN duration_days INTEGER NOT NULL DEFAULT 20
  CHECK(duration_days BETWEEN 1 AND 365);
