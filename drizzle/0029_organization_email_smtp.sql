ALTER TABLE "contact" ADD COLUMN IF NOT EXISTS "email" text;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "organization_email_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"from_name" text NOT NULL,
	"from_email" text NOT NULL,
	"smtp_host" text NOT NULL,
	"smtp_port" integer DEFAULT 587 NOT NULL,
	"smtp_secure" boolean DEFAULT false NOT NULL,
	"smtp_user" text NOT NULL,
	"smtp_pass_cipher" text NOT NULL,
	"smtp_pass_iv" text NOT NULL,
	"smtp_pass_tag" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"send_on_booking" boolean DEFAULT true NOT NULL,
	"verified_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "organization_email_settings" ADD CONSTRAINT "organization_email_settings_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "organization_email_settings_org_uq" ON "organization_email_settings" USING btree ("organization_id");
