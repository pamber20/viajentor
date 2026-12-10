import { formatCurrency } from "@/lib/travel/pricing";
import type { TravelQuoteDto } from "@/server/travel/quotes";
import type { TravelVoucherDto } from "@/server/travel/trips";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapEmailLayout(params: {
  agencyName: string;
  badge: string;
  title: string;
  bodyHtml: string;
  footerNote?: string;
}): string {
  return `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e5e7eb;">
      <tr>
        <td style="padding:22px 28px;background:#0f172a;color:#ffffff;">
          <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#94a3b8;font-weight:700;">${escapeHtml(params.badge)}</div>
          <div style="font-size:20px;font-weight:800;margin-top:4px;">${escapeHtml(params.agencyName)}</div>
        </td>
      </tr>
      <tr>
        <td style="padding:26px 28px;">
          <h1 style="margin:0 0 14px 0;font-size:18px;line-height:1.35;color:#0f172a;">${escapeHtml(params.title)}</h1>
          ${params.bodyHtml}
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e5e7eb;font-size:12px;color:#64748b;">
          ${escapeHtml(params.footerNote ?? `Enviado automáticamente desde ${params.agencyName}.`)}
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildTestEmailTemplate(params: {
  organizationName: string;
  fromEmail: string;
  smtpHost: string;
  smtpPort: number;
}): { subject: string; html: string; text: string } {
  const subject = `Prueba de conexión SMTP · ${params.organizationName}`;
  const html = wrapEmailLayout({
    agencyName: params.organizationName,
    badge: "Verificación SMTP",
    title: "Conexión de correo verificada correctamente",
    bodyHtml: `
      <p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">
        Este es un correo de prueba enviado desde la configuración SMTP de <strong>${escapeHtml(params.organizationName)}</strong>.
      </p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;font-size:13px;color:#334155;">
        <div><strong>Remitente:</strong> ${escapeHtml(params.fromEmail)}</div>
        <div style="margin-top:4px;"><strong>Servidor:</strong> ${escapeHtml(params.smtpHost)}:${params.smtpPort}</div>
      </div>
    `,
  });
  const text = `Prueba de conexión SMTP exitosa para ${params.organizationName} (${params.fromEmail} vía ${params.smtpHost}:${params.smtpPort}).`;
  return { subject, html, text };
}

export function buildBookingEmailTemplate(params: {
  organizationName: string;
  clientName: string;
  scheduledAtLabel: string;
  durationMinutes: number;
  meetingLink?: string | null;
  rescheduled?: boolean;
}): { subject: string; html: string; text: string } {
  const actionLabel = params.rescheduled ? "reprogramada" : "confirmada";
  const subject = `Cita ${actionLabel} · ${params.organizationName}`;
  const linkBlock = params.meetingLink
    ? `<p style="margin:16px 0 0 0;"><a href="${escapeHtml(params.meetingLink)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:10px 18px;border-radius:8px;">Unirse a la reunión</a></p>`
    : "";

  const html = wrapEmailLayout({
    agencyName: params.organizationName,
    badge: "Agenda",
    title: `Tu cita ha sido ${actionLabel}`,
    bodyHtml: `
      <p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">
        Hola <strong>${escapeHtml(params.clientName)}</strong>, te confirmamos los detalles de tu cita:
      </p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;font-size:13px;color:#334155;">
        <div><strong>Fecha y hora:</strong> ${escapeHtml(params.scheduledAtLabel)}</div>
        <div style="margin-top:4px;"><strong>Duración:</strong> ${params.durationMinutes} minutos</div>
      </div>
      ${linkBlock}
    `,
  });

  const text = [
    `Hola ${params.clientName}, tu cita con ${params.organizationName} ha sido ${actionLabel}.`,
    `Fecha y hora: ${params.scheduledAtLabel}`,
    `Duración: ${params.durationMinutes} minutos`,
    params.meetingLink ? `Enlace: ${params.meetingLink}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}

export function buildQuoteEmailTemplate(params: {
  agencyName: string;
  quote: TravelQuoteDto;
  customMessage?: string | null;
  hasPdfAttachment?: boolean;
}): { subject: string; html: string; text: string } {
  const { agencyName, quote, customMessage, hasPdfAttachment } = params;
  const totalFormatted = formatCurrency(quote.totals.finalTotal, quote.currency);
  const datesLabel =
    quote.startDate && quote.endDate
      ? `${quote.startDate} al ${quote.endDate}`
      : quote.startDate || "Por confirmar";
  const paxLabel = `${quote.passengers} adulto(s)${
    quote.childPassengers > 0 ? ` + ${quote.childPassengers} niño(s)` : ""
  }`;

  const subject = `Cotización ${quote.quoteNumber} · ${quote.destination} (${agencyName})`;

  const customBlock = customMessage?.trim()
    ? `<p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;white-space:pre-line;">${escapeHtml(customMessage.trim())}</p>`
    : `<p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">Hola <strong>${escapeHtml(quote.clientName)}</strong>, te compartimos el resumen de tu cotización de viaje preparada por <strong>${escapeHtml(agencyName)}</strong>.</p>`;

  const attachmentNote = hasPdfAttachment
    ? `<p style="margin:14px 0 0 0;font-size:13px;color:#475569;">📎 Adjuntamos el documento PDF completo con el itinerario, hoteles y condiciones de tu cotización.</p>`
    : "";

  const html = wrapEmailLayout({
    agencyName,
    badge: `Cotización ${quote.quoteNumber}`,
    title: `Propuesta de viaje a ${quote.destination}`,
    bodyHtml: `
      ${customBlock}
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;font-size:13px;color:#334155;line-height:1.7;">
        <div><strong>Cotización N°:</strong> ${escapeHtml(quote.quoteNumber)}</div>
        <div><strong>Destino:</strong> ${escapeHtml(quote.originCity ? `${quote.originCity} → ${quote.destination}` : quote.destination)}</div>
        <div><strong>Fechas:</strong> ${escapeHtml(datesLabel)}${quote.nights ? ` (${quote.nights} noches)` : ""}</div>
        <div><strong>Pasajeros:</strong> ${escapeHtml(paxLabel)}</div>
        <div style="margin-top:8px;padding-top:8px;border-top:1px solid #e2e8f0;font-size:15px;color:#0f172a;">
          <strong>Inversión total:</strong> ${escapeHtml(totalFormatted)}
        </div>
      </div>
      ${attachmentNote}
    `,
  });

  const text = [
    `Hola ${quote.clientName},`,
    customMessage?.trim() || `Te compartimos tu cotización ${quote.quoteNumber} para ${quote.destination}.`,
    `Fechas: ${datesLabel}`,
    `Pasajeros: ${paxLabel}`,
    `Inversión total: ${totalFormatted}`,
    hasPdfAttachment ? "Adjuntamos el PDF completo de la cotización." : null,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}

export function buildVoucherEmailTemplate(params: {
  agencyName: string;
  voucher: TravelVoucherDto;
  quote?: Pick<TravelQuoteDto, "clientName" | "destination" | "startDate" | "endDate"> | null;
  customMessage?: string | null;
  hasPdfAttachment?: boolean;
}): { subject: string; html: string; text: string } {
  const { agencyName, voucher, quote, customMessage, hasPdfAttachment } = params;
  const clientName =
    quote?.clientName ||
    voucher.hotelDetails?.reservationHolder ||
    (voucher.travelers?.[0]
      ? `${voucher.travelers[0].firstName} ${voucher.travelers[0].lastName}`.trim()
      : "Cliente");
  const destination =
    quote?.destination || voucher.flightDetails?.arrivalCity || "tu destino";
  const startDate =
    quote?.startDate || voucher.hotelDetails?.checkIn || voucher.flightDetails?.departureDate || null;
  const endDate =
    quote?.endDate || voucher.hotelDetails?.checkOut || voucher.flightDetails?.returnDate || null;
  const datesLabel =
    startDate && endDate
      ? `${startDate} al ${endDate}`
      : startDate || "Por confirmar";

  const subject = `Voucher ${voucher.voucherNumber} · ${destination} (${agencyName})`;

  const customBlock = customMessage?.trim()
    ? `<p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;white-space:pre-line;">${escapeHtml(customMessage.trim())}</p>`
    : `<p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">Hola <strong>${escapeHtml(clientName)}</strong>, adjuntamos tu voucher de servicios turísticos confirmado por <strong>${escapeHtml(agencyName)}</strong>.</p>`;

  const attachmentNote = hasPdfAttachment
    ? `<p style="margin:14px 0 0 0;font-size:13px;color:#475569;">📎 Revisa el archivo PDF adjunto con todos los detalles de vuelos, alojamiento, traslados y contactos de emergencia.</p>`
    : "";

  const html = wrapEmailLayout({
    agencyName,
    badge: `Voucher ${voucher.voucherNumber}`,
    title: `Voucher de viaje · ${destination}`,
    bodyHtml: `
      ${customBlock}
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;font-size:13px;color:#334155;line-height:1.7;">
        <div><strong>Voucher N°:</strong> ${escapeHtml(voucher.voucherNumber)}</div>
        <div><strong>Titular:</strong> ${escapeHtml(clientName)}</div>
        <div><strong>Destino:</strong> ${escapeHtml(destination)}</div>
        <div><strong>Fechas:</strong> ${escapeHtml(datesLabel)}</div>
        ${voucher.hotelDetails?.name ? `<div><strong>Hotel:</strong> ${escapeHtml(voucher.hotelDetails.name)}</div>` : ""}
        ${voucher.hotelDetails?.confirmationNumber ? `<div><strong>Confirmación hotel:</strong> ${escapeHtml(voucher.hotelDetails.confirmationNumber)}</div>` : ""}
      </div>
      ${attachmentNote}
    `,
  });

  const text = [
    `Hola ${clientName},`,
    customMessage?.trim() || `Te enviamos tu voucher ${voucher.voucherNumber} para ${destination}.`,
    `Fechas: ${datesLabel}`,
    voucher.hotelDetails?.name ? `Hotel: ${voucher.hotelDetails.name}` : null,
    hasPdfAttachment ? "Adjuntamos el PDF oficial del voucher." : null,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}

export function buildTravelTasksAlertEmailTemplate(params: {
  agencyName: string;
  tasks: {
    title: string;
    description?: string | null;
    dueDate: string;
    kindLabel: string;
    priority: string;
  }[];
}): { subject: string; html: string; text: string } {
  const count = params.tasks.length;
  const subject = `Recordatorios de seguimiento (${count}) · ${params.agencyName}`;

  const itemsHtml = params.tasks
    .map((t) => {
      const badgeColor = t.priority === "urgent" ? "#dc2626" : "#d97706";
      return `<li style="margin:0 0 12px 0;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid ${badgeColor};border-radius:8px;list-style:none;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:${badgeColor};">${escapeHtml(t.kindLabel)} · Vence: ${escapeHtml(t.dueDate)}</div>
        <div style="font-size:14px;font-weight:700;color:#0f172a;margin-top:3px;">${escapeHtml(t.title)}</div>
        ${t.description ? `<div style="font-size:12.5px;color:#475569;margin-top:4px;">${escapeHtml(t.description)}</div>` : ""}
      </li>`;
    })
    .join("");

  const html = wrapEmailLayout({
    agencyName: params.agencyName,
    badge: "Seguimiento y Recordatorios",
    title: `Tienes ${count} ${count === 1 ? "aviso pendiente" : "avisos pendientes"} de atención`,
    bodyHtml: `
      <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
        Se detectaron propuestas sin respuesta o vencimientos de depósitos/cuotas que requieren seguimiento en <strong>${escapeHtml(params.agencyName)}</strong>:
      </p>
      <ul style="margin:0;padding:0;">${itemsHtml}</ul>
    `,
    footerNote: `Puedes activar o desactivar estas alertas en cualquier momento desde Seguimiento en ${params.agencyName}.`,
  });

  const text = [
    `Recordatorios de seguimiento (${count}) - ${params.agencyName}`,
    ...params.tasks.map(
      (t) => `- [${t.kindLabel} | ${t.dueDate}] ${t.title}${t.description ? `: ${t.description}` : ""}`
    ),
  ].join("\n");

  return { subject, html, text };
}

export function buildEscalationEmailTemplate(params: {
  organizationName: string;
  contactName: string;
  contactPhone?: string | null;
  channel: string;
  reasonLabel: string;
  lastMessage?: string | null;
  inboxUrl?: string | null;
}): { subject: string; html: string; text: string } {
  const subject = `Atención humana requerida: ${params.contactName} · ${params.organizationName}`;
  const snippet = params.lastMessage?.trim();
  const messageBlock = snippet
    ? `<div style="margin-top:14px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 16px;font-size:13px;color:#78350f;">
        <div style="font-weight:700;margin-bottom:4px;">Último mensaje del cliente</div>
        <div style="white-space:pre-line;">${escapeHtml(snippet)}</div>
      </div>`
    : "";
  const linkBlock = params.inboxUrl
    ? `<p style="margin:18px 0 0 0;"><a href="${escapeHtml(params.inboxUrl)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:10px 18px;border-radius:8px;">Abrir Bandeja de entrada</a></p>`
    : "";

  const html = wrapEmailLayout({
    agencyName: params.organizationName,
    badge: "Escalado a humano",
    title: "Una conversación requiere atención humana",
    bodyHtml: `
      <p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#334155;">
        El agente de IA pausó su respuesta y escaló esta conversación para que un asesor la atienda.
      </p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;font-size:13px;color:#334155;line-height:1.7;">
        <div><strong>Contacto:</strong> ${escapeHtml(params.contactName)}</div>
        ${params.contactPhone ? `<div><strong>Teléfono:</strong> ${escapeHtml(params.contactPhone)}</div>` : ""}
        <div><strong>Canal:</strong> ${escapeHtml(params.channel)}</div>
        <div><strong>Motivo:</strong> ${escapeHtml(params.reasonLabel)}</div>
      </div>
      ${messageBlock}
      ${linkBlock}
    `,
  });

  const text = [
    `Atención humana requerida en ${params.organizationName}`,
    `Contacto: ${params.contactName}`,
    params.contactPhone ? `Teléfono: ${params.contactPhone}` : null,
    `Canal: ${params.channel}`,
    `Motivo: ${params.reasonLabel}`,
    snippet ? `Último mensaje: ${snippet}` : null,
    params.inboxUrl ? `Bandeja: ${params.inboxUrl}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}
