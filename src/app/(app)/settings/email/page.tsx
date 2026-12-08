import { requireSession } from "@/lib/auth/session";
import { getEmailSettings } from "@/server/email/settings";
import { EmailSettingsClient } from "@/components/settings/email-settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsEmailPage() {
  const session = await requireSession();
  const initialSettings = await getEmailSettings(session.organizationId);

  return <EmailSettingsClient initialSettings={initialSettings} />;
}
