import { notFound } from "next/navigation";
import { TiktokClient } from "@/components/settings/tiktok-client";
import { getSessionOrNull } from "@/lib/auth/session";
import { isChannelEnabled, isChannelEnabledForOrg } from "@/server/channels/enabled";

export const dynamic = "force-dynamic";

export default async function TiktokSettingsPage() {
  const session = await getSessionOrNull();
  const enabled = session?.organizationId
    ? await isChannelEnabledForOrg(session.organizationId, "tiktok")
    : isChannelEnabled("tiktok");
  if (!enabled) notFound();
  return <TiktokClient />;
}
