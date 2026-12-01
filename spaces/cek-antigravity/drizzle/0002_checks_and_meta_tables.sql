DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  checked_at INTEGER NOT NULL,
  source TEXT NOT NULL,
  status TEXT NOT NULL,
  error TEXT,
  account TEXT,
  model TEXT,
  skill_count INTEGER,
  gemini_weekly_remaining INTEGER,
  gemini_weekly_reset_at TEXT,
  gemini_five_hour_remaining INTEGER,
  gemini_five_hour_reset_at TEXT,
  alt_weekly_remaining INTEGER,
  alt_weekly_reset_at TEXT,
  alt_five_hour_remaining INTEGER,
  alt_five_hour_reset_at TEXT
);
--> statement-breakpoint
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
