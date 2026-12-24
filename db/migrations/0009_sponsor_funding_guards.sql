-- Enforce sponsor-revenue provenance and prevent concurrent over-reservation.
-- Wallet ledger and sponsor receipts are append-only; corrections require reversal entries.
CREATE TRIGGER IF NOT EXISTS sponsor_receipt_admin_guard
BEFORE INSERT ON sponsor_revenue_funding
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM users WHERE id=NEW.verified_by AND role='admin' AND status='active'
  ) THEN RAISE(ABORT, 'sponsor receipts must be verified by an active admin') END;
END;

CREATE TRIGGER IF NOT EXISTS wallet_sponsor_credit_guard
BEFORE INSERT ON wallet_ledger
WHEN NEW.funding_source='sponsor_ad_revenue' AND NEW.direction='credit'
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1
    FROM ad_reward_claims c
    JOIN ad_view_sessions s ON s.id=c.session_id
    WHERE NEW.request_type='adjustment'
      AND NEW.request_id='ad_reward:'||s.id
      AND c.user_id=NEW.user_id
      AND c.amount_pkr=NEW.amount_pkr
  ) THEN RAISE(ABORT, 'sponsor credits must originate from a valid ad reward claim') END;
END;

CREATE TRIGGER IF NOT EXISTS wallet_sponsor_debit_guard
BEFORE INSERT ON wallet_ledger
WHEN NEW.funding_source='sponsor_ad_revenue' AND NEW.direction='debit'
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM withdrawal_requests w
    WHERE NEW.request_type='withdrawal'
      AND NEW.request_id=w.id
      AND w.user_id=NEW.user_id
      AND w.amount_pkr=NEW.amount_pkr
      AND w.status='paid'
      AND w.funding_source='sponsor_ad_revenue'
  ) THEN RAISE(ABORT, 'sponsor debits must match a paid sponsor-funded withdrawal') END;
END;

CREATE TRIGGER IF NOT EXISTS sponsor_withdrawal_balance_guard
BEFORE INSERT ON withdrawal_requests
WHEN NEW.funding_source='sponsor_ad_revenue'
BEGIN
  SELECT CASE WHEN NEW.amount_pkr > (
    COALESCE((SELECT SUM(CASE WHEN direction='credit' THEN amount_pkr ELSE -amount_pkr END)
      FROM wallet_ledger WHERE user_id=NEW.user_id AND funding_source='sponsor_ad_revenue'),0)
    - COALESCE((SELECT SUM(amount_pkr) FROM withdrawal_requests
      WHERE user_id=NEW.user_id AND funding_source='sponsor_ad_revenue' AND status IN ('pending','approved')),0)
  ) THEN RAISE(ABORT, 'insufficient sponsor-funded reward balance') END;
END;

CREATE TRIGGER IF NOT EXISTS wallet_ledger_no_update
BEFORE UPDATE ON wallet_ledger
BEGIN
  SELECT RAISE(ABORT, 'wallet ledger is append-only');
END;
CREATE TRIGGER IF NOT EXISTS wallet_ledger_no_delete
BEFORE DELETE ON wallet_ledger
BEGIN
  SELECT RAISE(ABORT, 'wallet ledger is append-only');
END;
CREATE TRIGGER IF NOT EXISTS sponsor_funding_no_update
BEFORE UPDATE ON sponsor_revenue_funding
BEGIN
  SELECT RAISE(ABORT, 'sponsor funding receipts are append-only');
END;
CREATE TRIGGER IF NOT EXISTS sponsor_funding_no_delete
BEFORE DELETE ON sponsor_revenue_funding
BEGIN
  SELECT RAISE(ABORT, 'sponsor funding receipts are append-only');
END;
