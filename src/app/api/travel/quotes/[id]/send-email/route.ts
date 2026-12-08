import { z } from "zod";
import { apiError, parseBody, withAuth } from "@/lib/api";
import { getEmailSettings } from "@/server/email/settings";
import { sendOrganizationEmail } from "@/server/email/smtp";
import { buildQuoteEmailTemplate } from "@/server/email/templates";
import { getQuote, updateQuote } from "@/server/travel/quotes";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const sendQuoteEmailSchema = z.object({
  to: z.string().trim().email("Ingresa un correo electrónico válido"),
  message: z.string().trim().max(2000).optional(),
  pdfBase64: z.string().max(15_000_000).optional(),
  filename: z.string().trim().max(180).optional(),
});

export const POST = withAuth(async (session, req: Request, ctx: RouteContext) => {
  const { id } = await ctx.params;
  const body = await parseBody(req, sendQuoteEmailSchema);
  if (!body.ok) return body.response;

  const quote = await getQuote({ organizationId: session.organizationId, id });
  if (!quote) {
    return apiError(404, "not_found", "Cotización no encontrada");
  }

  const emailSettings = await getEmailSettings(session.organizationId);
  if (!emailSettings || !emailSettings.enabled) {
    return apiError(
      400,
      "smtp_not_configured",
      "Configura y activa el correo SMTP de tu organización en Ajustes → Correo antes de enviar cotizaciones."
    );
  }

  try {
    const hasPdf = Boolean(body.data.pdfBase64);
    const tpl = buildQuoteEmailTemplate({
      agencyName: emailSettings.fromName,
      quote,
      customMessage: body.data.message,
      hasPdfAttachment: hasPdf,
    });

    const filename =
      body.data.filename ||
      `Cotizacion_${quote.quoteNumber || "Viaje"}.pdf`;

    await sendOrganizationEmail(session.organizationId, {
      to: body.data.to,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      attachments: hasPdf
        ? [
            {
              filename,
              content: body.data.pdfBase64!,
              encoding: "base64",
              contentType: "application/pdf",
            },
          ]
        : undefined,
    });

    // Actualizar estado a 'sent' si estaba en borrador y guardar clientEmail si faltaba
    const shouldUpdateStatus = quote.status === "draft";
    const shouldUpdateEmail = !quote.clientEmail;
    if (shouldUpdateStatus || shouldUpdateEmail) {
      await updateQuote({
        organizationId: session.organizationId,
        id: quote.id,
        ...(shouldUpdateStatus ? { status: "sent" } : {}),
        ...(shouldUpdateEmail ? { clientEmail: body.data.to } : {}),
      }).catch(() => {});
    }

    return Response.json({ ok: true });
  } catch (err) {
    console.error("[quotes] error enviando cotización por correo:", err);
    return apiError(
      500,
      "email_send_failed",
      err instanceof Error ? err.message : "No se pudo enviar la cotización por correo"
    );
  }
});
