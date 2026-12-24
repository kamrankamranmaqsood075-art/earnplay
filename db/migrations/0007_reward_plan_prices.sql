-- Add an explicit service price to each reward plan for transparent plan comparison.
-- Existing plans default to 0 until an admin sets the actual price; do not infer or invent prices.
ALTER TABLE reward_plans ADD COLUMN price_pkr INTEGER NOT NULL DEFAULT 0 CHECK(price_pkr >= 0);
