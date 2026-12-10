CREATE TABLE IF NOT EXISTS "travel_task" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"contact_id" text,
	"quote_id" text,
	"assigned_user_id" text,
	"kind" text DEFAULT 'manual' NOT NULL,
	"priority" text DEFAULT 'normal' NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"due_date" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"auto_key" text,
	"email_notified_at" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "travel_task" ADD CONSTRAINT "travel_task_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "travel_task" ADD CONSTRAINT "travel_task_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "travel_task" ADD CONSTRAINT "travel_task_quote_id_travel_quote_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."travel_quote"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "travel_task" ADD CONSTRAINT "travel_task_assigned_user_id_user_id_fk" FOREIGN KEY ("assigned_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "travel_task_org_status_due_idx" ON "travel_task" USING btree ("organization_id","status","due_date");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "travel_task_org_quote_idx" ON "travel_task" USING btree ("organization_id","quote_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "travel_task_org_autokey_uq" ON "travel_task" USING btree ("organization_id","auto_key");
