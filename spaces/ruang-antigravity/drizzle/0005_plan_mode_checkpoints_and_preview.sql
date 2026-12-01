ALTER TABLE tasks ADD COLUMN plan TEXT;
--> statement-breakpoint
ALTER TABLE tasks ADD COLUMN plan_state TEXT NOT NULL DEFAULT 'langsung';
--> statement-breakpoint
ALTER TABLE tasks ADD COLUMN checkpoint_id INTEGER;
--> statement-breakpoint
ALTER TABLE workspaces ADD COLUMN preview_state TEXT NOT NULL DEFAULT 'mati';
--> statement-breakpoint
ALTER TABLE workspaces ADD COLUMN preview_url TEXT;
--> statement-breakpoint
ALTER TABLE workspaces ADD COLUMN preview_note TEXT;
--> statement-breakpoint
CREATE TABLE checkpoints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL,
  task_id INTEGER,
  label TEXT NOT NULL DEFAULT '',
  dir TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'membuat',
  note TEXT,
  created_at INTEGER NOT NULL
);
