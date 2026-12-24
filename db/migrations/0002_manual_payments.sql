-- Manual wallet transfers foundation.
-- Real-money activity is intentionally OFF until the operator obtains provider/legal approval
-- and completes authenticated API routes + admin UI. Never enable by editing this default.
CREATE TABLE IF NOT EXISTS payment_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  manual_payments_enabled INTEGER NOT NULL DEFAULT 0 CHECK (manual_payments_enabled IN (0,1)),
  deposits_enabled INTEGER NOT NULL DEFAULT 0 CHECK (deposits_enabled IN (0,1)),
  withdrawals_enabled INTEGER NOT NULL DEFAULT 0 CHECK (withdrawals_enabled IN (0,1)),
  min_deposit_pkr INTEGER NOT NULL DEFAULT 100 CHECK (min_deposit_pkr >= 0),
  max_deposit_pkr INTEGER NOT NULL DEFAULT 50000 CHECK (max_deposit_pkr >= min_deposit_pkr),
  min_withdrawal_pkr INTEGER NOT NULL DEFAULT 100 CHECK (min_withdrawal_pkr >= 0),
  max_withdrawal_pkr INTEGER NOT NULL DEFAULT 50000 CHECK (max_withdrawal_pkr >= min_withdrawal_pkr),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO payment_settings(id) VALUES (1);

CREATE TABLE IF NOT EXISTS payment_methods (
  id TEXT PRIMARY KEY,
  method_type TEXT NOT NULL CHECK (method_type IN ('jazzcash','easypaisa','sadapay','upaisa','bank_iban')),
  display_name TEXT NOT NULL,
  account_title TEXT NOT NULL DEFAULT '',
  account_identifier TEXT NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS deposit_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  payment_method_id TEXT NOT NULL REFERENCES payment_methods(id),
  amount_pkr INTEGER NOT NULL CHECK (amount_pkr > 0),
  sender_account_hint TEXT NOT NULL DEFAULT '',
  transaction_reference TEXT NOT NULL,
  proof_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  admin_note TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT REFERENCES users(id),
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS deposit_requests_user_created ON deposit_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS deposit_requests_status_created ON deposit_requests(status, created_at DESC);

CREATE TABLE IF NOT EXISTS withdrawal_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  method_type TEXT NOT NULL CHECK (method_type IN ('jazzcash','easypaisa','sadapay','upaisa','bank_iban')),
  beneficiary_title TEXT NOT NULL,
  beneficiary_identifier TEXT NOT NULL,
  amount_pkr INTEGER NOT NULL CHECK (amount_pkr > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','paid')),
  admin_note TEXT NOT NULL DEFAULT '',
  payout_reference TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT REFERENCES users(id),
  reviewed_at TEXT,
  paid_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS withdrawal_requests_user_created ON withdrawal_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS withdrawal_requests_status_created ON withdrawal_requests(status, created_at DESC);


-- Admin-managed payout source accounts. These are outbound-only choices; the admin
-- records which permitted account actually funded each manual withdrawal.
CREATE TABLE IF NOT EXISTS payout_accounts (
  id TEXT PRIMARY KEY,
  method_type TEXT NOT NULL CHECK (method_type IN ('jazzcash','easypaisa','sadapay','upaisa','bank_iban')),
  display_name TEXT NOT NULL,
  account_title TEXT NOT NULL,
  account_identifier TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Append-only accounting record. A request may be credited/debited at most once.
CREATE TABLE IF NOT EXISTS wallet_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  request_type TEXT NOT NULL CHECK (request_type IN ('deposit','withdrawal','adjustment')),
  request_id TEXT,
  direction TEXT NOT NULL CHECK (direction IN ('credit','debit')),
  amount_pkr INTEGER NOT NULL CHECK (amount_pkr > 0),
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(request_type, request_id)
);
CREATE INDEX IF NOT EXISTS wallet_ledger_user_created ON wallet_ledger(user_id, created_at DESC);
