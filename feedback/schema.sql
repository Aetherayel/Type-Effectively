CREATE TABLE IF NOT EXISTS submissions (id TEXT PRIMARY KEY, submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), card_json TEXT NOT NULL, fit INTEGER CHECK(fit BETWEEN 1 AND 5), feedback TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS submissions_date ON submissions(submitted_at);

CREATE TABLE IF NOT EXISTS engagement_daily (
  day TEXT NOT NULL,
  event TEXT NOT NULL CHECK(event IN ('view_direct','view_reddit','view_search','view_shared','view_other','personal_build','sample_build','shared_build','card_export','trained_export','share_copy','prompt_copy','feedback_confirmed')),
  n INTEGER NOT NULL CHECK(n BETWEEN 0 AND 10000),
  PRIMARY KEY (day,event)
) WITHOUT ROWID;
