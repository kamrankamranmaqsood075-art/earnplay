-- Third-party ad network units are separate from sponsored reward creatives.
-- Raw inline JavaScript is intentionally not stored or executed.
CREATE TABLE IF NOT EXISTS network_ad_units (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK(provider IN ('adsense','adsterra','banner')),
  name TEXT NOT NULL,
  placement_key TEXT NOT NULL,
  script_url TEXT NOT NULL DEFAULT '',
  publisher_id TEXT NOT NULL DEFAULT '',
  ad_slot TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  destination_url TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK(
    (provider='adsense' AND script_url='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js' AND publisher_id<>'' AND ad_slot<>'')
    OR (provider='adsterra' AND script_url<>'' AND publisher_id='' AND ad_slot='')
    OR (provider='banner' AND script_url='' AND image_url<>'' AND destination_url<>'')
  )
);
CREATE INDEX IF NOT EXISTS network_ad_units_placement_enabled
  ON network_ad_units(placement_key,enabled);
