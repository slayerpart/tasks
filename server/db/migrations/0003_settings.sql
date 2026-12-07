ALTER TABLE "sync_users" ADD COLUMN "theme" text;--> statement-breakpoint
ALTER TABLE "sync_users" ADD COLUMN "settings_version" bigint DEFAULT 0 NOT NULL;