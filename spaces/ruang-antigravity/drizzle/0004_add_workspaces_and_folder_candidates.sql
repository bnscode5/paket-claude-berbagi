CREATE TABLE workspaces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  dir TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  github_repo TEXT,
  github_account TEXT,
  is_default INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'siap',
  status_note TEXT,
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
ALTER TABLE tasks ADD COLUMN workspace_id INTEGER;
