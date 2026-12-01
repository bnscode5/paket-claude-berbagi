ALTER TABLE tasks ADD COLUMN narration integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE tasks ADD COLUMN format text DEFAULT 'vertikal' NOT NULL;
--> statement-breakpoint
ALTER TABLE tasks ADD COLUMN style_preset text DEFAULT 'bebas' NOT NULL;
