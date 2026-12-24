import pathlib
import sqlite3
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "db" / "migrations"


class MigrationIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA foreign_keys = ON")
        for migration in sorted(MIGRATIONS.glob("*.sql")):
            with self.subTest(migration=migration.name):
                self.db.executescript(migration.read_text(encoding="utf-8"))

        self.db.execute(
            """INSERT INTO users
               (id,email,password_hash,role,status,email_verified_at,session_version)
               VALUES ('admin-1','admin@example.test','hash','admin','active',CURRENT_TIMESTAMP,0)"""
        )
        self.db.execute(
            """INSERT INTO users
               (id,email,password_hash,role,status,email_verified_at,session_version)
               VALUES ('user-1','user@example.test','hash','user','active',CURRENT_TIMESTAMP,0)"""
        )
        self.db.commit()

    def tearDown(self):
        self.db.close()

    def test_all_migrations_apply_and_seed_seven_disabled_twenty_day_plans(self):
        rows = self.db.execute(
            "SELECT price_pkr,daily_view_limit,duration_days,enabled FROM reward_plans ORDER BY price_pkr"
        ).fetchall()
        self.assertEqual([r["price_pkr"] for r in rows], [200, 500, 1000, 3000, 5000, 8000, 10000])
        self.assertEqual([r["daily_view_limit"] for r in rows], [1, 3, 5, 15, 25, 40, 50])
        self.assertTrue(all(r["duration_days"] == 20 and r["enabled"] == 0 for r in rows))
        settings = self.db.execute("SELECT manual_payments_enabled,deposits_enabled,withdrawals_enabled FROM payment_settings WHERE id=1").fetchone()
        self.assertEqual(tuple(settings), (0, 0, 0))

    def test_only_sponsor_receipts_fund_pool_and_claim_creates_sponsor_credit(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                """INSERT INTO sponsor_revenue_funding
                   (id,pool_id,sponsor_name,receipt_reference,amount_pkr,received_at,verified_by)
                   VALUES ('bad','main_sponsor_pool','Sponsor','R-BAD',500,CURRENT_TIMESTAMP,'user-1')"""
            )
        self.db.execute(
            """INSERT INTO sponsor_revenue_funding
               (id,pool_id,sponsor_name,receipt_reference,amount_pkr,received_at,verified_by)
               VALUES ('receipt-1','main_sponsor_pool','Sponsor A','R-100',1000,CURRENT_TIMESTAMP,'admin-1')"""
        )
        self.db.execute("UPDATE reward_pools SET enabled=1 WHERE id='main_sponsor_pool'")
        self.db.execute("UPDATE reward_plans SET enabled=1 WHERE id='tier_200'")
        self.db.execute(
            """INSERT INTO sponsored_ads(id,title,enabled) VALUES ('ad-1','Test sponsor creative',1)"""
        )
        self.db.execute("INSERT INTO plan_ad_placements(plan_id,ad_id) VALUES ('tier_200','ad-1')")
        self.db.execute(
            """INSERT INTO user_subscriptions
               (id,user_id,plan_id,status,starts_at,ends_at,activated_by)
               VALUES ('sub-1','user-1','tier_200','active',datetime('now','-1 hour'),datetime('now','+20 days'),'admin-1')"""
        )
        now = int(__import__("time").time())
        self.db.execute(
            """INSERT INTO ad_view_sessions
               (id,user_id,plan_id,ad_id,pool_id,subscription_id,reward_pkr,started_at,claim_after,expires_at)
               VALUES ('session-1','user-1','tier_200','ad-1','main_sponsor_pool','sub-1',1,?,?,?)""",
            (now - 60, now - 30, now + 900),
        )
        self.db.execute(
            """INSERT INTO ad_reward_claims(id,session_id,user_id,pool_id,amount_pkr,claimed_at)
               VALUES ('claim-1','session-1','user-1','main_sponsor_pool',1,?)""",
            (now,),
        )
        credit = self.db.execute(
            "SELECT direction,amount_pkr,funding_source,request_id FROM wallet_ledger WHERE user_id='user-1'"
        ).fetchone()
        self.assertEqual(tuple(credit), ("credit", 1, "sponsor_ad_revenue", "ad_reward:session-1"))
        pool = self.db.execute("SELECT total_funded_pkr,remaining_pkr FROM reward_pools WHERE id='main_sponsor_pool'").fetchone()
        self.assertEqual(tuple(pool), (1000, 999))

    def test_user_deposit_credit_cannot_be_withdrawn_as_sponsor_reward(self):
        self.db.execute(
            """INSERT INTO wallet_ledger
               (id,user_id,request_type,request_id,direction,amount_pkr,description,funding_source)
               VALUES ('deposit-credit','user-1','deposit','deposit-1','credit',500,'Deposit','non_sponsor')"""
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                """INSERT INTO withdrawal_requests
                   (id,user_id,method_type,beneficiary_title,beneficiary_identifier,amount_pkr,status,funding_source)
                   VALUES ('withdraw-1','user-1','jazzcash','User','03000000000',100,'pending','sponsor_ad_revenue')"""
            )

    def test_second_active_session_and_daily_claim_limit_are_rejected(self):
        self.db.execute("UPDATE reward_pools SET enabled=1, total_funded_pkr=100, remaining_pkr=100 WHERE id='main_sponsor_pool'")
        self.db.execute("UPDATE reward_plans SET enabled=1 WHERE id='tier_200'")
        self.db.execute("INSERT INTO sponsored_ads(id,title,enabled) VALUES ('ad-limit','Limit test ad',1)")
        self.db.execute("INSERT INTO plan_ad_placements(plan_id,ad_id) VALUES ('tier_200','ad-limit')")
        self.db.execute(
            """INSERT INTO user_subscriptions
               (id,user_id,plan_id,status,starts_at,ends_at,activated_by)
               VALUES ('sub-limit','user-1','tier_200','active',datetime('now','-1 hour'),datetime('now','+20 days'),'admin-1')"""
        )
        now = int(__import__("time").time())
        self.db.execute(
            """INSERT INTO ad_view_sessions
               (id,user_id,plan_id,ad_id,pool_id,subscription_id,reward_pkr,started_at,claim_after,expires_at)
               VALUES ('active-one','user-1','tier_200','ad-limit','main_sponsor_pool','sub-limit',1,?,?,?)""",
            (now, now + 30, now + 930),
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                """INSERT INTO ad_view_sessions
                   (id,user_id,plan_id,ad_id,pool_id,subscription_id,reward_pkr,started_at,claim_after,expires_at)
                   VALUES ('active-two','user-1','tier_200','ad-limit','main_sponsor_pool','sub-limit',1,?,?,?)""",
                (now + 1, now + 31, now + 931),
            )
        self.db.execute(
            """INSERT INTO ad_reward_claims(id,session_id,user_id,pool_id,amount_pkr,claimed_at)
               VALUES ('first-limit-claim','active-one','user-1','main_sponsor_pool',1,?)""",
            (now + 30,),
        )
        self.db.execute(
            """INSERT INTO ad_view_sessions
               (id,user_id,plan_id,ad_id,pool_id,subscription_id,reward_pkr,started_at,claim_after,expires_at)
               VALUES ('active-after-claim','user-1','tier_200','ad-limit','main_sponsor_pool','sub-limit',1,?,?,?)""",
            (now + 31, now + 61, now + 961),
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                """INSERT INTO ad_reward_claims(id,session_id,user_id,pool_id,amount_pkr,claimed_at)
                   VALUES ('second-limit-claim','active-after-claim','user-1','main_sponsor_pool',1,?)""",
                (now + 61,),
            )

    def test_wallet_ledger_and_sponsor_receipts_are_append_only(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                """INSERT INTO wallet_ledger
                   (id,user_id,request_type,request_id,direction,amount_pkr,funding_source)
                   VALUES ('manual-sponsor','user-1','adjustment','fake','credit',10,'sponsor_ad_revenue')"""
            )
        self.db.execute(
            """INSERT INTO wallet_ledger
               (id,user_id,request_type,request_id,direction,amount_pkr,funding_source)
               VALUES ('ordinary-credit','user-1','adjustment','ordinary-1','credit',20,'non_sponsor')"""
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE wallet_ledger SET amount_pkr=999 WHERE id='ordinary-credit'")
        self.db.execute(
            """INSERT INTO sponsor_revenue_funding
               (id,pool_id,sponsor_name,receipt_reference,amount_pkr,received_at,verified_by)
               VALUES ('receipt-2','main_sponsor_pool','Sponsor B','R-200',100,CURRENT_TIMESTAMP,'admin-1')"""
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE sponsor_revenue_funding SET amount_pkr=200 WHERE id='receipt-2'")


    def test_network_ad_units_are_separate_and_disabled_by_default(self):
        self.db.execute(
            """INSERT INTO network_ad_units
               (id,provider,name,placement_key,image_url,destination_url)
               VALUES ('banner-01','banner','Sidebar banner','site-sidebar',
                       'https://cdn.example.test/banner.png','https://sponsor.example.test')"""
        )
        row = self.db.execute(
            "SELECT provider,enabled FROM network_ad_units WHERE id='banner-01'"
        ).fetchone()
        self.assertEqual(tuple(row), ("banner", 0))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                """INSERT INTO network_ad_units
                   (id,provider,name,placement_key,script_url,publisher_id,ad_slot)
                   VALUES ('bad-inline','adsense','Unsafe','site-top','javascript:alert(1)','ca-pub-1234567890123456','123')"""
            )


if __name__ == "__main__":
    unittest.main()
