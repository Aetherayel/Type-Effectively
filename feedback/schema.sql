CREATE TABLE IF NOT EXISTS submissions (id TEXT PRIMARY KEY, submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), card_json TEXT NOT NULL, fit INTEGER CHECK(fit BETWEEN 1 AND 5), feedback TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS submissions_date ON submissions(submitted_at);
