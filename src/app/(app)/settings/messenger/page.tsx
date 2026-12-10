import { notFound } from "next/navigation";
import { MessengerClient } from "@/components/settings/messenger-client";
import { getSessionOrNull } from "@/lib/auth/session";
import { isChannelEnabled, isChannelEnabledForOrg } from "@/server/channels/enabled";

export const dynamic = "force-dynamic";

export default async function MessengerSettingsPage() {
  const session = await getSessionOrNull();
  const enabled = session?.organizationId
    ? await isChannelEnabledForOrg(session.organizationId, "messenger")
    : isChannelEnabled("messenger");
  if (!enabled) notFound();
  return <MessengerClient />;
}
