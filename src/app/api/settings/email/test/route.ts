import { z } from "zod";
import { apiError, parseBody, withConfigAuth } from "@/lib/api";
import {
  emailSettingsInputSchema,
  getEmailSettingsWithSecret,
  markEmailSettingsVerified,
} from "@/server/email/settings";
import { testSmtpConnection } from "@/server/email/smtp";

export const dynamic = "force-dynamic";

const testEmailSchema = emailSettingsInputSchema.extend({
  testRecipientEmail: z
    .string()
    .trim()
    .email("Ingresa un correo destino válido para la prueba")
    .optional()
    .or(z.literal("")),
});

export const POST = withConfigAuth(async (session, req: Request) => {
  const body = await parseBody(req, testEmailSchema);
  if (!body.ok) return body.response;

  const data = body.data;
  let smtpPass = data.smtpPass?.trim() ?? "";

  if (!smtpPass) {
    const existing = await getEmailSettingsWithSecret(session.organizationId);
    if (!existing?.smtpPass) {
      return apiError(
        400,
        "missing_smtp_password",
        "Ingresa la contraseña o App Password SMTP para probar la conexión."
      );
    }
    smtpPass = existing.smtpPass;
  }

  try {
    const result = await testSmtpConnection(
      {
        fromName: data.fromName,
        fromEmail: data.fromEmail,
        smtpHost: data.smtpHost,
        smtpPort: data.smtpPort,
        smtpSecure: data.smtpSecure ?? false,
        smtpUser: data.smtpUser,
        smtpPass,
      },
      data.testRecipientEmail || null
    );

    // Si ya existe registro guardado en la org, marcar como verificado
    await markEmailSettingsVerified(session.organizationId).catch(() => {});

    return Response.json({
      ok: true,
      sentTestEmail: result.sentTestEmail,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "No se pudo establecer conexión con el servidor SMTP";
    return apiError(400, "smtp_test_failed", message);
  }
});
