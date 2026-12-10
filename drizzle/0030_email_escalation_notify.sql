ALTER TABLE "organization_email_settings" ADD COLUMN IF NOT EXISTS "notify_on_escalation" boolean DEFAULT true NOT NULL;
