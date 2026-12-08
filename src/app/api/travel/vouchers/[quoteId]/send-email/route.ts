import { z } from "zod";
import { apiError, parseBody, withAuth } from "@/lib/api";
import { getEmailSettings } from "@/server/email/settings";
import { sendOrganizationEmail } from "@/server/email/smtp";
import { buildVoucherEmailTemplate } from "@/server/email/templates";
import { getQuote } from "@/server/travel/quotes";
import { getVoucher } from "@/server/travel/trips";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ quoteId: string }> };

const sendVoucherEmailSchema = z.object({
  to: z.string().trim().email("Ingresa un correo electrónico válido"),
  message: z.string().trim().max(2000).optional(),
  pdfBase64: z.string().max(15_000_000).optional(),
  filename: z.string().trim().max(180).optional(),
});

export const POST = withAuth(async (session, req: Request, ctx: RouteContext) => {
  const { quoteId } = await ctx.params;
  const body = await parseBody(req, sendVoucherEmailSchema);
  if (!body.ok) return body.response;

  const [voucher, quote] = await Promise.all([
    getVoucher({ organizationId: session.organizationId, quoteId }),
    getQuote({ organizationId: session.organizationId, id: quoteId }),
  ]);
  if (!voucher) {
    return apiError(404, "not_found", "Voucher no encontrado para esta reserva");
  }

  const emailSettings = await getEmailSettings(session.organizationId);
  if (!emailSettings || !emailSettings.enabled) {
    return apiError(
      400,
      "smtp_not_configured",
      "Configura y activa el correo SMTP de tu organización en Ajustes → Correo antes de enviar vouchers."
    );
  }

  try {
    const hasPdf = Boolean(body.data.pdfBase64);
    const tpl = buildVoucherEmailTemplate({
      agencyName: emailSettings.fromName,
      voucher,
      quote,
      customMessage: body.data.message,
      hasPdfAttachment: hasPdf,
    });

    const filename =
      body.data.filename ||
      `Voucher_${voucher.voucherNumber || "Turistico"}.pdf`;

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

    return Response.json({ ok: true });
  } catch (err) {
    console.error("[vouchers] error enviando voucher por correo:", err);
    return apiError(
      500,
      "email_send_failed",
      err instanceof Error ? err.message : "No se pudo enviar el voucher por correo"
    );
  }
});
