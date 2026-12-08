import nodemailer from "nodemailer";
import { getEmailSettingsWithSecret } from "./settings";
import { buildTestEmailTemplate } from "./templates";

export type SmtpConnectionConfig = {
  fromName: string;
  fromEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
};

export type EmailAttachment = {
  filename: string;
  content: Buffer | string;
  encoding?: "base64" | "utf-8";
  contentType?: string;
};

export type SendEmailPayload = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
};

export function createSmtpTransport(config: SmtpConnectionConfig) {
  return nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpSecure,
    auth: {
      user: config.smtpUser,
      pass: config.smtpPass,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

function formatFromHeader(fromName: string, fromEmail: string): string {
  const safeName = fromName.replace(/["\r\n]/g, "").trim();
  return safeName ? `"${safeName}" <${fromEmail}>` : fromEmail;
}

export async function testSmtpConnection(
  config: SmtpConnectionConfig,
  testRecipientEmail?: string | null
): Promise<{ ok: true; sentTestEmail: boolean }> {
  const transporter = createSmtpTransport(config);
  try {
    await transporter.verify();

    const recipient = testRecipientEmail?.trim();
    if (recipient) {
      const tpl = buildTestEmailTemplate({
        organizationName: config.fromName,
        fromEmail: config.fromEmail,
        smtpHost: config.smtpHost,
        smtpPort: config.smtpPort,
      });
      await transporter.sendMail({
        from: formatFromHeader(config.fromName, config.fromEmail),
        to: recipient,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
      });
      return { ok: true, sentTestEmail: true };
    }

    return { ok: true, sentTestEmail: false };
  } finally {
    transporter.close();
  }
}

export async function sendOrganizationEmail(
  organizationId: string,
  payload: SendEmailPayload
): Promise<{ ok: true; messageId: string }> {
  const settings = await getEmailSettingsWithSecret(organizationId);
  if (!settings) {
    throw new Error(
      "Esta organización aún no tiene un servidor de correo SMTP configurado. Configúralo en Ajustes → Correo."
    );
  }
  if (!settings.enabled) {
    throw new Error(
      "El envío de correos está desactivado para esta organización. Actívalo en Ajustes → Correo."
    );
  }

  const transporter = createSmtpTransport(settings);
  try {
    const info = await transporter.sendMail({
      from: formatFromHeader(settings.fromName, settings.fromEmail),
      to: payload.to,
      replyTo: payload.replyTo ?? settings.fromEmail,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
      attachments: payload.attachments?.map((att) => ({
        filename: att.filename,
        content: att.content,
        encoding: att.encoding,
        contentType: att.contentType,
      })),
    });

    return { ok: true, messageId: info.messageId || "" };
  } finally {
    transporter.close();
  }
}
