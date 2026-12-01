DROP TABLE entries;
--> statement-breakpoint
CREATE TABLE exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  jenjang TEXT NOT NULL,
  subject TEXT NOT NULL,
  class_label TEXT NOT NULL,
  pg_count INTEGER NOT NULL,
  option_count INTEGER NOT NULL,
  key_json TEXT NOT NULL,
  pg_weight INTEGER NOT NULL,
  essay_count INTEGER NOT NULL,
  essay_max INTEGER NOT NULL,
  normalize_to INTEGER NOT NULL,
  essay_guide TEXT NOT NULL DEFAULT '',
  key_notes TEXT NOT NULL DEFAULT '',
  template_status TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE rosters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_name TEXT NOT NULL,
  jenjang TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  roster_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id INTEGER NOT NULL,
  student_id INTEGER,
  student_name TEXT NOT NULL,
  class_label TEXT NOT NULL DEFAULT '',
  room TEXT NOT NULL DEFAULT '',
  batch INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'menunggu',
  pg_answers_json TEXT NOT NULL,
  essay_scores_json TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
