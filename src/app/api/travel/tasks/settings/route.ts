import { parseBody, withConfigAuth } from "@/lib/api";
import { travelOpsSettingsSchema } from "@/lib/travel/tasks";
import {
  getTravelOpsSettings,
  syncAutomatedTasks,
  updateTravelOpsSettings,
} from "@/server/travel/tasks";

export const dynamic = "force-dynamic";

export const GET = withConfigAuth(async (session) => {
  const settings = await getTravelOpsSettings(session.organizationId);
  return Response.json({ settings });
});

export const PATCH = withConfigAuth(async (session, req: Request) => {
  const body = await parseBody(req, travelOpsSettingsSchema);
  if (!body.ok) return body.response;

  const settings = await updateTravelOpsSettings(session.organizationId, {
    quoteFollowupDays: body.data.quoteFollowupDays,
    paymentNoticeDays: body.data.paymentNoticeDays,
    emailAlertsEnabled: body.data.emailAlertsEnabled,
    alertRecipientEmail: body.data.alertRecipientEmail?.trim() || null,
  });

  // Forzar sincronización tras cambiar umbrales o activar alertas
  await syncAutomatedTasks(session.organizationId, { force: true });

  return Response.json({ settings });
});
