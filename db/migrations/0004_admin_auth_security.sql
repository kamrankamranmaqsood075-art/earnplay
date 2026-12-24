-- Admin transaction controls, verified-email state, one-time email tokens and audit trail.
ALTER TABLE users ADD COLUMN email_verified_at TEXT;
ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE withdrawal_requests ADD COLUMN payout_account_id TEXT REFERENCES payout_accounts(id);
CREATE TABLE IF NOT EXISTS auth_email_tokens (
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token_hash TEXT NOT NULL UNIQUE,purpose TEXT NOT NULL CHECK(purpose IN ('verify_email','password_reset')),
 expires_at INTEGER NOT NULL,used_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS auth_email_tokens_user_purpose ON auth_email_tokens(user_id,purpose,expires_at);
CREATE TABLE IF NOT EXISTS admin_audit_logs (
 id TEXT PRIMARY KEY,admin_user_id TEXT NOT NULL REFERENCES users(id),action TEXT NOT NULL,
 entity_type TEXT NOT NULL,entity_id TEXT NOT NULL,details TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS admin_audit_logs_entity ON admin_audit_logs(entity_type,entity_id,created_at DESC);