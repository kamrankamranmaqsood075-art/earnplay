-- Prevent the same provider transaction reference being claimed repeatedly
-- against the same receiving account.
CREATE UNIQUE INDEX IF NOT EXISTS deposit_reference_once
ON deposit_requests(payment_method_id, transaction_reference);
