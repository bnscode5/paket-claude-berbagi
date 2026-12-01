CREATE TABLE auto_analyses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  url TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  max_clips INTEGER NOT NULL DEFAULT 5,
  format TEXT NOT NULL DEFAULT 'vertikal',
  status TEXT NOT NULL DEFAULT 'menunggu',
  video_title TEXT,
  video_uploader TEXT,
  video_duration_sec REAL,
  transcript_source TEXT,
  summary TEXT,
  agent_task_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  finished_at INTEGER
);
--> statement-breakpoint
CREATE TABLE clip_suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  analysis_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  start_text TEXT NOT NULL,
  end_text TEXT NOT NULL,
  start_sec REAL NOT NULL,
  end_sec REAL NOT NULL,
  score INTEGER,
  status TEXT NOT NULL DEFAULT 'menunggu',
  clip_id INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
