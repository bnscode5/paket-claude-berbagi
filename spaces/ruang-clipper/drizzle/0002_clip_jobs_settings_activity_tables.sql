DROP TABLE entries;
--> statement-breakpoint
CREATE TABLE clips (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  url TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  video_title TEXT,
  video_uploader TEXT,
  video_duration_sec REAL,
  info_state TEXT NOT NULL DEFAULT 'belum',
  info_note TEXT,
  start_text TEXT NOT NULL,
  end_text TEXT NOT NULL,
  start_sec REAL NOT NULL,
  end_sec REAL NOT NULL,
  format TEXT NOT NULL DEFAULT 'vertikal',
  status TEXT NOT NULL DEFAULT 'antre',
  result TEXT,
  output_path TEXT,
  output_rel_path TEXT,
  duration_sec REAL,
  size_bytes INTEGER,
  width INTEGER,
  height INTEGER,
  poster_blob_key TEXT,
  agent_task_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  finished_at INTEGER
);
--> statement-breakpoint
CREATE TABLE settings (
  id INTEGER PRIMARY KEY,
  tools_state TEXT NOT NULL DEFAULT 'belum',
  tools_note TEXT,
  ytdlp_version TEXT,
  ffmpeg_version TEXT,
  skills_note TEXT,
  tools_checked_at INTEGER,
  preview_state TEXT NOT NULL DEFAULT 'mati',
  preview_url TEXT,
  preview_note TEXT,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  clip_id INTEGER,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
