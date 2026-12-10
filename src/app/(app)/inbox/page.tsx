import { InboxClient } from "@/components/inbox/inbox-client";
import { canConfigure } from "@/lib/auth/roles";
import { getSessionOrNull } from "@/lib/auth/session";
import { CHANNEL_ORDER } from "@/lib/channels";
import { enabledChannels, enabledChannelsForOrg } from "@/server/channels/enabled";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  // 026 — Eliminar una conversación es de quien administra el negocio. El
  // servidor lo exige en la ruta; esto solo decide si la opción se enseña.
  const session = await getSessionOrNull();
  const enabled = session?.organizationId
    ? await enabledChannelsForOrg(session.organizationId)
    : enabledChannels();
  const channels = CHANNEL_ORDER.filter((c) => enabled.has(c));

  return <InboxClient channels={channels} canDelete={canConfigure(session?.role)} />;
}
