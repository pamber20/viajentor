import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { extractBranding } from "@/lib/branding";
import { getDb, schema } from "@/lib/db";
import { getEmailSettings } from "./settings";
import { sendOrganizationEmail } from "./smtp";
import { buildEscalationEmailTemplate } from "./templates";

const HANDOFF_REASON_LABELS: Record<string, string> = {
  cliente: "El cliente pidió hablar con un humano",
  modelo: "El agente decidió escalar según sus reglas",
  error: "Error del proveedor de IA",
  ventana: "Ventana de 24h cerrada",
  hostilidad: "El cliente mostró hostilidad",
  manual_reply: "Respuesta manual desde el teléfono",
};

const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  messenger: "Messenger",
  tiktok: "TikTok",
};

const emailCheck = z.string().trim().email();

function resolveInboxUrl(): string | null {
  const base =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim() ||
    "";
  if (!base) return null;
  return `${base.replace(/\/$/, "")}/inbox`;
}

/**
 * Envía un aviso best-effort al "Email secundario / soporte" (`agency.email2`)
 * cuando una conversación real escala a atención humana y la opción
 * `notifyOnEscalation` está habilitada en Ajustes → Correo.
 */
export async function notifyEscalationByEmail(params: {
  organizationId: string;
  conversationId: string;
  reason: string;
}): Promise<void> {
  try {
    const emailSettings = await getEmailSettings(params.organizationId);
    if (
      !emailSettings ||
      !emailSettings.enabled ||
      !emailSettings.notifyOnEscalation
    ) {
      return;
    }

    const db = getDb();
    const [org] = await db
      .select({ name: schema.organization.name, metadata: schema.organization.metadata })
      .from(schema.organization)
      .where(eq(schema.organization.id, params.organizationId))
      .limit(1);
    if (!org) return;

    const branding = extractBranding(org.metadata);
    const parsedEmail = emailCheck.safeParse(branding.agency?.email2 ?? "");
    if (!parsedEmail.success) return;

    const [conv] = await db
      .select({
        isTest: schema.conversation.isTest,
        channel: schema.conversation.channel,
        contactName: schema.contact.name,
        contactPhone: schema.contact.phone,
      })
      .from(schema.conversation)
      .innerJoin(schema.contact, eq(schema.conversation.contactId, schema.contact.id))
      .where(
        and(
          eq(schema.conversation.id, params.conversationId),
          eq(schema.conversation.organizationId, params.organizationId)
        )
      )
      .limit(1);

    if (!conv || conv.isTest) return;

    const [lastMsg] = await db
      .select({ text: schema.message.text })
      .from(schema.message)
      .where(
        and(
          eq(schema.message.conversationId, params.conversationId),
          eq(schema.message.organizationId, params.organizationId),
          eq(schema.message.direction, "in")
        )
      )
      .orderBy(desc(schema.message.createdAt))
      .limit(1);

    const tpl = buildEscalationEmailTemplate({
      organizationName: emailSettings.fromName || org.name,
      contactName: conv.contactName || "Cliente",
      contactPhone: conv.contactPhone,
      channel: CHANNEL_LABELS[conv.channel] ?? conv.channel,
      reasonLabel: HANDOFF_REASON_LABELS[params.reason] ?? params.reason,
      lastMessage: lastMsg?.text ? lastMsg.text.slice(0, 500) : null,
      inboxUrl: resolveInboxUrl(),
    });

    await sendOrganizationEmail(params.organizationId, {
      to: parsedEmail.data,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
    });
  } catch (err) {
    console.warn("[email] error enviando notificación de escalado:", err);
  }
}
