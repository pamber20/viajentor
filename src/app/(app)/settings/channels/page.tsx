import { notFound } from "next/navigation";
import { ChannelsClient } from "@/components/settings/channels-client";
import { getSessionOrNull } from "@/lib/auth/session";
import { enabledChannels, enabledChannelsForOrg } from "@/server/channels/enabled";
import { ZERNIO_CHANNELS } from "@/server/zernio/conexiones";

export const dynamic = "force-dynamic";

export default async function ChannelsSettingsPage() {
  const session = await getSessionOrNull();
  const orgChannels = session?.organizationId
    ? await enabledChannelsForOrg(session.organizationId)
    : enabledChannels();
  // Con WhatsApp solo esta pantalla no existe en esta organización (ADR-001).
  if (!ZERNIO_CHANNELS.some((c) => orgChannels.has(c))) notFound();
  return <ChannelsClient />;
}
