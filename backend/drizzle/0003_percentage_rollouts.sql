ALTER TYPE "public"."evaluation_reason" ADD VALUE 'ROLLOUT_MATCH';--> statement-breakpoint
ALTER TYPE "public"."evaluation_reason" ADD VALUE 'ROLLOUT_EXCLUDED';--> statement-breakpoint
ALTER TYPE "public"."evaluation_reason" ADD VALUE 'MISSING_TARGETING_KEY';--> statement-breakpoint
ALTER TABLE "flag_configurations" ADD COLUMN "rollout_percentage" integer DEFAULT 100 NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_logs" ADD COLUMN "rollout_percentage" integer;--> statement-breakpoint
ALTER TABLE "flag_configurations" ADD CONSTRAINT "flag_configurations_rollout_percentage_range" CHECK ("flag_configurations"."rollout_percentage" between 0 and 100);