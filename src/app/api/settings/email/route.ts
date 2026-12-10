import { apiError, parseBody, withConfigAuth } from "@/lib/api";
import {
  deleteEmailSettings,
  emailSettingsInputSchema,
  getEmailSettings,
  upsertEmailSettings,
} from "@/server/email/settings";

export const dynamic = "force-dynamic";

export const GET = withConfigAuth(async (session) => {
  const settings = await getEmailSettings(session.organizationId);
  return Response.json(
    { settings },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
});

export const PUT = withConfigAuth(async (session, req: Request) => {
  const body = await parseBody(req, emailSettingsInputSchema);
  if (!body.ok) return body.response;

  try {
    const settings = await upsertEmailSettings(session.organizationId, {
      ...body.data,
      smtpSecure: body.data.smtpSecure ?? false,
      smtpPass: body.data.smtpPass ?? "",
      enabled: body.data.enabled ?? true,
      sendOnBooking: body.data.sendOnBooking ?? true,
      notifyOnEscalation: body.data.notifyOnEscalation ?? true,
    });
    return Response.json({ settings });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "No se pudo guardar la configuración SMTP";
    return apiError(400, "email_settings_error", message);
  }
});

export const DELETE = withConfigAuth(async (session) => {
  await deleteEmailSettings(session.organizationId);
  return Response.json({ ok: true });
});
