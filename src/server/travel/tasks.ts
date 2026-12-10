import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { newId } from "@/lib/db/ids";
import { scoped } from "@/lib/db/tenant";
import { getTodayIsoDate } from "@/lib/travel/departures";
import { formatCurrency } from "@/lib/travel/pricing";
import {
  evaluateInstallmentDue,
  evaluateQuoteFollowup,
  extractTravelOpsSettings,
  mergeTravelOpsMetadata,
  TRAVEL_TASK_KIND_LABELS,
  type TravelOpsSettings,
  type TravelTaskKind,
  type TravelTaskPriority,
  type TravelTaskStatus,
} from "@/lib/travel/tasks";
import type { TravelCurrency, TravelInstallment } from "@/lib/travel/types";
import { getEmailSettings } from "@/server/email/settings";
import { sendOrganizationEmail } from "@/server/email/smtp";
import { buildTravelTasksAlertEmailTemplate } from "@/server/email/templates";

export interface TravelTaskDto {
  id: string;
  organizationId: string;
  contactId: string | null;
  quoteId: string | null;
  assignedUserId: string | null;
  kind: TravelTaskKind;
  priority: TravelTaskPriority;
  title: string;
  description: string | null;
  dueDate: string;
  status: TravelTaskStatus;
  autoKey: string | null;
  emailNotifiedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  contactName?: string | null;
  contactPhone?: string | null;
  quoteNumber?: string | null;
  destination?: string | null;
  isBooking?: boolean;
}

const lastSyncByOrg = new Map<string, number>();
const SYNC_THROTTLE_MS = 120_000;

export async function getTravelOpsSettings(
  organizationId: string
): Promise<TravelOpsSettings> {
  const db = getDb();
  const [row] = await db
    .select({ metadata: schema.organization.metadata })
    .from(schema.organization)
    .where(eq(schema.organization.id, organizationId))
    .limit(1);
  return extractTravelOpsSettings(row?.metadata);
}

export async function updateTravelOpsSettings(
  organizationId: string,
  patch: Partial<TravelOpsSettings>
): Promise<TravelOpsSettings> {
  const db = getDb();
  const [row] = await db
    .select({ metadata: schema.organization.metadata })
    .from(schema.organization)
    .where(eq(schema.organization.id, organizationId))
    .limit(1);

  const nextMeta = mergeTravelOpsMetadata(row?.metadata, patch);
  await db
    .update(schema.organization)
    .set({ metadata: nextMeta })
    .where(eq(schema.organization.id, organizationId));

  lastSyncByOrg.delete(organizationId);
  return extractTravelOpsSettings(nextMeta);
}

/**
 * Sincroniza tareas automáticas para una organización:
 * 1) Propuestas sin respuesta tras `quoteFollowupDays` días.
 * 2) Vencimientos de depósitos / cuotas en `amortizationSchedule` dentro de `paymentNoticeDays` o vencidas.
 * 3) Cierra automáticamente tareas resueltas (cotización aceptada/rechazada o cuota pagada).
 * 4) Si `emailAlertsEnabled` está activo y hay SMTP habilitado, envía un correo resumen por las nuevas alertas.
 */
export async function syncAutomatedTasks(
  organizationId: string,
  options?: { force?: boolean; sendEmails?: boolean }
): Promise<{ created: number; resolved: number; emailed: number }> {
  const nowMs = Date.now();
  const lastSync = lastSyncByOrg.get(organizationId) ?? 0;
  if (!options?.force && nowMs - lastSync < SYNC_THROTTLE_MS) {
    return { created: 0, resolved: 0, emailed: 0 };
  }
  lastSyncByOrg.set(organizationId, nowMs);

  const db = getDb();
  const ops = await getTravelOpsSettings(organizationId);
  const todayIso = getTodayIsoDate();

  const [quotes, existingAutoTasks] = await Promise.all([
    db
      .select({
        id: schema.travelQuote.id,
        contactId: schema.travelQuote.contactId,
        quoteNumber: schema.travelQuote.quoteNumber,
        bookingNumber: schema.travelQuote.bookingNumber,
        clientName: schema.travelQuote.clientName,
        destination: schema.travelQuote.destination,
        currency: schema.travelQuote.currency,
        status: schema.travelQuote.status,
        isBooking: schema.travelQuote.isBooking,
        amortizationSchedule: schema.travelQuote.amortizationSchedule,
        updatedAt: schema.travelQuote.updatedAt,
      })
      .from(schema.travelQuote)
      .where(scoped(schema.travelQuote.organizationId, organizationId)),
    db
      .select()
      .from(schema.travelTask)
      .where(scoped(schema.travelTask.organizationId, organizationId)),
  ]);

  const existingByKey = new Map<string, (typeof existingAutoTasks)[number]>();
  for (const t of existingAutoTasks) {
    if (t.autoKey) existingByKey.set(t.autoKey, t);
  }

  const activeAutoKeys = new Set<string>();
  let created = 0;
  let resolved = 0;

  for (const q of quotes) {
    // 1) Propuestas sin respuesta
    const followup = evaluateQuoteFollowup({
      status: q.status,
      isBooking: q.isBooking,
      updatedAtMs: q.updatedAt.getTime(),
      nowMs,
      followupDays: ops.quoteFollowupDays,
    });
    const followupKey = `quote_followup:${q.id}`;
    if (followup.needsFollowup) {
      activeAutoKeys.add(followupKey);
      const existing = existingByKey.get(followupKey);
      const title = `Seguimiento propuesta ${q.quoteNumber} · ${q.clientName}`;
      const description = `Destino: ${q.destination}. Lleva ${followup.daysSilent} día(s) sin respuesta (estado: ${q.status}).`;

      if (!existing) {
        await db
          .insert(schema.travelTask)
          .values({
            id: newId("travelTask"),
            organizationId,
            contactId: q.contactId,
            quoteId: q.id,
            kind: "quote_followup",
            priority: followup.priority,
            title,
            description,
            dueDate: todayIso,
            status: "pending",
            autoKey: followupKey,
          })
          .onConflictDoNothing();
        created++;
      } else if (existing.status === "pending" && existing.priority !== followup.priority) {
        await db
          .update(schema.travelTask)
          .set({ priority: followup.priority, description, updatedAt: new Date() })
          .where(eq(schema.travelTask.id, existing.id));
      }
    }

    // 2) Vencimientos de depósitos y cuotas
    const isRejectedOrExpired = q.status === "rejected" || q.status === "expired";
    const schedule = (q.amortizationSchedule ?? []) as TravelInstallment[];
    if (!isRejectedOrExpired && Array.isArray(schedule) && schedule.length > 0) {
      for (const inst of schedule) {
        if (!inst?.id || !inst.dueDate) continue;
        const dueEval = evaluateInstallmentDue({
          dueDate: inst.dueDate,
          status: inst.status,
          todayIso,
          noticeDays: ops.paymentNoticeDays,
        });
        const paymentKey = `payment_due:${q.id}:${inst.id}`;
        if (dueEval.needsReminder) {
          activeAutoKeys.add(paymentKey);
          const existing = existingByKey.get(paymentKey);
          const codeLabel = inst.code || "Cuota / Depósito";
          const amountLabel = formatCurrency(
            Number(inst.amount ?? 0),
            (q.currency as TravelCurrency) || "COP"
          );
          const refNumber = q.bookingNumber || q.quoteNumber;
          const title = `${dueEval.isOverdue ? "Pago vencido" : "Pago por vencer"}: ${codeLabel} · ${q.clientName}`;
          const description = `${refNumber} (${q.destination}) — Valor: ${amountLabel}. Vencimiento: ${inst.dueDate}.`;

          if (!existing) {
            await db
              .insert(schema.travelTask)
              .values({
                id: newId("travelTask"),
                organizationId,
                contactId: q.contactId,
                quoteId: q.id,
                kind: "payment_due",
                priority: dueEval.priority,
                title,
                description,
                dueDate: inst.dueDate,
                status: "pending",
                autoKey: paymentKey,
              })
              .onConflictDoNothing();
            created++;
          } else if (existing.status === "pending" && existing.priority !== dueEval.priority) {
            await db
              .update(schema.travelTask)
              .set({ priority: dueEval.priority, title, description, updatedAt: new Date() })
              .where(eq(schema.travelTask.id, existing.id));
          }
        }
      }
    }
  }

  // 3) Auto-completar tareas automáticas cuya condición ya se resolvió
  const toResolveIds: string[] = [];
  for (const t of existingAutoTasks) {
    if (
      t.status === "pending" &&
      t.autoKey &&
      (t.kind === "quote_followup" || t.kind === "payment_due") &&
      !activeAutoKeys.has(t.autoKey)
    ) {
      toResolveIds.push(t.id);
    }
  }
  if (toResolveIds.length > 0) {
    const now = new Date();
    await db
      .update(schema.travelTask)
      .set({ status: "completed", completedAt: now, updatedAt: now })
      .where(
        scoped(
          schema.travelTask.organizationId,
          organizationId,
          inArray(schema.travelTask.id, toResolveIds)
        )
      );
    resolved = toResolveIds.length;
  }

  // 4) Envío automático de alertas por correo SMTP (si está activado en la organización)
  let emailed = 0;
  if (options?.sendEmails !== false && ops.emailAlertsEnabled) {
    const emailSettings = await getEmailSettings(organizationId);
    const recipient = ops.alertRecipientEmail || emailSettings?.fromEmail || null;
    if (emailSettings?.enabled && recipient) {
      const unnotified = await db
        .select()
        .from(schema.travelTask)
        .where(
          scoped(
            schema.travelTask.organizationId,
            organizationId,
            and(
              eq(schema.travelTask.status, "pending"),
              isNull(schema.travelTask.emailNotifiedAt)
            )
          )
        )
        .orderBy(asc(schema.travelTask.dueDate))
        .limit(20);

      const autoUnnotified = unnotified.filter((t) => Boolean(t.autoKey));
      if (autoUnnotified.length > 0) {
        try {
          const tpl = buildTravelTasksAlertEmailTemplate({
            agencyName: emailSettings.fromName,
            tasks: autoUnnotified.map((t) => ({
              title: t.title,
              description: t.description,
              dueDate: t.dueDate,
              kindLabel: TRAVEL_TASK_KIND_LABELS[t.kind as TravelTaskKind] ?? t.kind,
              priority: t.priority,
            })),
          });
          await sendOrganizationEmail(organizationId, {
            to: recipient,
            subject: tpl.subject,
            html: tpl.html,
            text: tpl.text,
          });
          const now = new Date();
          await db
            .update(schema.travelTask)
            .set({ emailNotifiedAt: now, updatedAt: now })
            .where(
              scoped(
                schema.travelTask.organizationId,
                organizationId,
                inArray(
                  schema.travelTask.id,
                  autoUnnotified.map((t) => t.id)
                )
              )
            );
          emailed = autoUnnotified.length;
        } catch (err) {
          console.warn("[travel-tasks] fallo enviando correo de alertas:", err);
        }
      }
    }
  }

  return { created, resolved, emailed };
}

export async function listTravelTasks(
  organizationId: string,
  options?: { status?: TravelTaskStatus | "all"; kind?: TravelTaskKind | "all" }
): Promise<TravelTaskDto[]> {
  const db = getDb();
  const conditions = [scoped(schema.travelTask.organizationId, organizationId)];
  if (options?.status && options.status !== "all") {
    conditions.push(eq(schema.travelTask.status, options.status));
  }
  if (options?.kind && options.kind !== "all") {
    conditions.push(eq(schema.travelTask.kind, options.kind));
  }

  const rows = await db
    .select({
      task: schema.travelTask,
      contactName: schema.contact.name,
      contactPhone: schema.contact.phone,
      quoteNumber: schema.travelQuote.quoteNumber,
      destination: schema.travelQuote.destination,
      isBooking: schema.travelQuote.isBooking,
    })
    .from(schema.travelTask)
    .leftJoin(schema.contact, eq(schema.travelTask.contactId, schema.contact.id))
    .leftJoin(schema.travelQuote, eq(schema.travelTask.quoteId, schema.travelQuote.id))
    .where(and(...conditions))
    .orderBy(asc(schema.travelTask.dueDate), desc(schema.travelTask.createdAt));

  return rows.map((r) => ({
    id: r.task.id,
    organizationId: r.task.organizationId,
    contactId: r.task.contactId,
    quoteId: r.task.quoteId,
    assignedUserId: r.task.assignedUserId,
    kind: r.task.kind as TravelTaskKind,
    priority: r.task.priority as TravelTaskPriority,
    title: r.task.title,
    description: r.task.description,
    dueDate: r.task.dueDate,
    status: r.task.status as TravelTaskStatus,
    autoKey: r.task.autoKey,
    emailNotifiedAt: r.task.emailNotifiedAt ? r.task.emailNotifiedAt.toISOString() : null,
    completedAt: r.task.completedAt ? r.task.completedAt.toISOString() : null,
    createdAt: r.task.createdAt.toISOString(),
    updatedAt: r.task.updatedAt.toISOString(),
    contactName: r.contactName ?? null,
    contactPhone: r.contactPhone ?? null,
    quoteNumber: r.quoteNumber ?? null,
    destination: r.destination ?? null,
    isBooking: r.isBooking ?? false,
  }));
}

export async function createTravelTask(input: {
  organizationId: string;
  title: string;
  description?: string | null;
  dueDate: string;
  priority?: TravelTaskPriority;
  kind?: TravelTaskKind;
  contactId?: string | null;
  quoteId?: string | null;
  assignedUserId?: string | null;
}): Promise<TravelTaskDto> {
  const db = getDb();
  const id = newId("travelTask");
  const [row] = await db
    .insert(schema.travelTask)
    .values({
      id,
      organizationId: input.organizationId,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      dueDate: input.dueDate,
      priority: input.priority ?? "normal",
      kind: input.kind ?? "manual",
      contactId: input.contactId ?? null,
      quoteId: input.quoteId ?? null,
      assignedUserId: input.assignedUserId ?? null,
      status: "pending",
    })
    .returning();

  return {
    id: row!.id,
    organizationId: row!.organizationId,
    contactId: row!.contactId,
    quoteId: row!.quoteId,
    assignedUserId: row!.assignedUserId,
    kind: row!.kind as TravelTaskKind,
    priority: row!.priority as TravelTaskPriority,
    title: row!.title,
    description: row!.description,
    dueDate: row!.dueDate,
    status: row!.status as TravelTaskStatus,
    autoKey: row!.autoKey,
    emailNotifiedAt: null,
    completedAt: null,
    createdAt: row!.createdAt.toISOString(),
    updatedAt: row!.updatedAt.toISOString(),
  };
}

export async function updateTravelTask(
  organizationId: string,
  id: string,
  patch: {
    status?: TravelTaskStatus;
    title?: string;
    description?: string | null;
    dueDate?: string;
    priority?: TravelTaskPriority;
  }
): Promise<TravelTaskDto | null> {
  const db = getDb();
  const now = new Date();
  const [row] = await db
    .update(schema.travelTask)
    .set({
      ...(patch.status !== undefined
        ? {
            status: patch.status,
            completedAt: patch.status === "completed" ? now : null,
          }
        : {}),
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.description !== undefined
        ? { description: patch.description?.trim() || null }
        : {}),
      ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
      ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
      updatedAt: now,
    })
    .where(
      scoped(
        schema.travelTask.organizationId,
        organizationId,
        eq(schema.travelTask.id, id)
      )
    )
    .returning();

  if (!row) return null;
  return {
    id: row.id,
    organizationId: row.organizationId,
    contactId: row.contactId,
    quoteId: row.quoteId,
    assignedUserId: row.assignedUserId,
    kind: row.kind as TravelTaskKind,
    priority: row.priority as TravelTaskPriority,
    title: row.title,
    description: row.description,
    dueDate: row.dueDate,
    status: row.status as TravelTaskStatus,
    autoKey: row.autoKey,
    emailNotifiedAt: row.emailNotifiedAt ? row.emailNotifiedAt.toISOString() : null,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function deleteTravelTask(
  organizationId: string,
  id: string
): Promise<boolean> {
  const db = getDb();
  const [deleted] = await db
    .delete(schema.travelTask)
    .where(
      scoped(
        schema.travelTask.organizationId,
        organizationId,
        eq(schema.travelTask.id, id)
      )
    )
    .returning({ id: schema.travelTask.id });
  return Boolean(deleted);
}
