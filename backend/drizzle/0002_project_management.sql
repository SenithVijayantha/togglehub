ALTER TABLE "projects" ADD COLUMN "key" varchar(100);--> statement-breakpoint
UPDATE "projects" SET "key" = 'project-' || "id"::text;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "key" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "environments" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_key_unique" UNIQUE("key");
