import { eq } from "drizzle-orm";
import { z } from "zod";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/db/ids";

export const emailSettingsInputSchema = z.object({
  fromName: z.string().trim().min(1, "El nombre del remitente es obligatorio").max(120),
  fromEmail: z.string().trim().email("Ingresa un correo remitente válido"),
  smtpHost: z.string().trim().min(1, "El servidor SMTP (Host) es obligatorio").max(255),
  smtpPort: z.coerce
    .number()
    .int("El puerto debe ser un número entero")
    .min(1, "Puerto inválido")
    .max(65535, "Puerto inválido"),
  smtpSecure: z.boolean().default(false),
  smtpUser: z.string().trim().min(1, "El usuario SMTP es obligatorio").max(255),
  smtpPass: z.string().optional().default(""),
  enabled: z.boolean().default(true),
  sendOnBooking: z.boolean().default(true),
  notifyOnEscalation: z.boolean().default(true),
});

export type EmailSettingsInput = z.infer<typeof emailSettingsInputSchema>;

export type OrganizationEmailSettingsPublic = {
  id: string;
  organizationId: string;
  fromName: string;
  fromEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  hasPassword: boolean;
  enabled: boolean;
  sendOnBooking: boolean;
  notifyOnEscalation: boolean;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OrganizationEmailSettingsSecret = OrganizationEmailSettingsPublic & {
  smtpPass: string;
};

type Row = typeof schema.organizationEmailSettings.$inferSelect;

function toPublic(row: Row): OrganizationEmailSettingsPublic {
  return {
    id: row.id,
    organizationId: row.organizationId,
    fromName: row.fromName,
    fromEmail: row.fromEmail,
    smtpHost: row.smtpHost,
    smtpPort: row.smtpPort,
    smtpSecure: row.smtpSecure,
    smtpUser: row.smtpUser,
    hasPassword: Boolean(row.smtpPassCipher),
    enabled: row.enabled,
    sendOnBooking: row.sendOnBooking,
    notifyOnEscalation: row.notifyOnEscalation,
    verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getEmailSettings(
  organizationId: string
): Promise<OrganizationEmailSettingsPublic | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(schema.organizationEmailSettings)
    .where(eq(schema.organizationEmailSettings.organizationId, organizationId))
    .limit(1);

  return row ? toPublic(row) : null;
}

export async function getEmailSettingsWithSecret(
  organizationId: string
): Promise<OrganizationEmailSettingsSecret | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(schema.organizationEmailSettings)
    .where(eq(schema.organizationEmailSettings.organizationId, organizationId))
    .limit(1);

  if (!row) return null;

  const smtpPass = decryptSecret({
    cipher: row.smtpPassCipher,
    iv: row.smtpPassIv,
    tag: row.smtpPassTag,
  });

  return {
    ...toPublic(row),
    smtpPass,
  };
}

export async function upsertEmailSettings(
  organizationId: string,
  input: EmailSettingsInput
): Promise<OrganizationEmailSettingsPublic> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(schema.organizationEmailSettings)
    .where(eq(schema.organizationEmailSettings.organizationId, organizationId))
    .limit(1);

  const rawPass = input.smtpPass?.trim() ?? "";

  if (!existing && !rawPass) {
    throw new Error("La contraseña o App Password SMTP es obligatoria al configurar por primera vez.");
  }

  const encrypted = rawPass
    ? encryptSecret(rawPass)
    : {
        cipher: existing!.smtpPassCipher,
        iv: existing!.smtpPassIv,
        tag: existing!.smtpPassTag,
      };

  const now = new Date();

  if (existing) {
    const connectionChanged =
      existing.smtpHost !== input.smtpHost ||
      existing.smtpPort !== input.smtpPort ||
      existing.smtpSecure !== input.smtpSecure ||
      existing.smtpUser !== input.smtpUser ||
      Boolean(rawPass);

    const [updated] = await db
      .update(schema.organizationEmailSettings)
      .set({
        fromName: input.fromName,
        fromEmail: input.fromEmail,
        smtpHost: input.smtpHost,
        smtpPort: input.smtpPort,
        smtpSecure: input.smtpSecure,
        smtpUser: input.smtpUser,
        smtpPassCipher: encrypted.cipher,
        smtpPassIv: encrypted.iv,
        smtpPassTag: encrypted.tag,
        enabled: input.enabled,
        sendOnBooking: input.sendOnBooking,
        notifyOnEscalation: input.notifyOnEscalation,
        ...(connectionChanged ? { verifiedAt: null } : {}),
        updatedAt: now,
      })
      .where(eq(schema.organizationEmailSettings.id, existing.id))
      .returning();

    return toPublic(updated!);
  }

  const id = newId("emailSettings");
  const [created] = await db
    .insert(schema.organizationEmailSettings)
    .values({
      id,
      organizationId,
      fromName: input.fromName,
      fromEmail: input.fromEmail,
      smtpHost: input.smtpHost,
      smtpPort: input.smtpPort,
      smtpSecure: input.smtpSecure,
      smtpUser: input.smtpUser,
      smtpPassCipher: encrypted.cipher,
      smtpPassIv: encrypted.iv,
      smtpPassTag: encrypted.tag,
      enabled: input.enabled,
      sendOnBooking: input.sendOnBooking,
      notifyOnEscalation: input.notifyOnEscalation,
      verifiedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return toPublic(created!);
}

export async function markEmailSettingsVerified(organizationId: string): Promise<void> {
  const db = getDb();
  await db
    .update(schema.organizationEmailSettings)
    .set({ verifiedAt: new Date(), updatedAt: new Date() })
    .where(eq(schema.organizationEmailSettings.organizationId, organizationId));
}

export async function deleteEmailSettings(organizationId: string): Promise<boolean> {
  const db = getDb();
  const [deleted] = await db
    .delete(schema.organizationEmailSettings)
    .where(eq(schema.organizationEmailSettings.organizationId, organizationId))
    .returning({ id: schema.organizationEmailSettings.id });
  return Boolean(deleted);
}
