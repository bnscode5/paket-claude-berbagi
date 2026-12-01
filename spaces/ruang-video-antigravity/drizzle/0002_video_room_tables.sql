DROP TABLE entries;
--> statement-breakpoint
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  instruction TEXT NOT NULL,
  pipeline TEXT NOT NULL DEFAULT 'bebas',
  status TEXT NOT NULL DEFAULT 'antre',
  result TEXT,
  plan TEXT,
  plan_state TEXT NOT NULL DEFAULT 'langsung',
  output_path TEXT,
  output_rel_path TEXT,
  duration_sec REAL,
  size_bytes INTEGER,
  width INTEGER,
  height INTEGER,
  poster_blob_key TEXT,
  agent_task_id TEXT,
  workspace_id INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  finished_at INTEGER
);
--> statement-breakpoint
CREATE TABLE accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL DEFAULT '',
  model TEXT,
  quota_note TEXT,
  is_active INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'idle',
  status_note TEXT,
  last_checked_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE workspaces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  dir TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_default INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'siap',
  status_note TEXT,
  preview_state TEXT NOT NULL DEFAULT 'mati',
  preview_url TEXT,
  preview_note TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE folder_candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  dir TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id INTEGER,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
