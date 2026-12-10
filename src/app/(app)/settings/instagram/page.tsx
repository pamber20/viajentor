import { notFound } from "next/navigation";
import { InstagramClient } from "@/components/settings/instagram-client";
import { getSessionOrNull } from "@/lib/auth/session";
import { isChannelEnabled, isChannelEnabledForOrg } from "@/server/channels/enabled";

export const dynamic = "force-dynamic";

export default async function InstagramSettingsPage() {
  const session = await getSessionOrNull();
  const enabled = session?.organizationId
    ? await isChannelEnabledForOrg(session.organizationId, "instagram")
    : isChannelEnabled("instagram");
  if (!enabled) notFound();
  return <InstagramClient />;
}
