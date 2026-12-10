import { z } from "zod";
import { parseOrgMetadataObject } from "@/lib/tenants";

export const TRAVEL_TASK_KINDS = [
  "quote_followup",
  "payment_due",
  "departure_prep",
  "passport_expiry",
  "manual",
] as const;

export type TravelTaskKind = (typeof TRAVEL_TASK_KINDS)[number];

export const TRAVEL_TASK_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type TravelTaskPriority = (typeof TRAVEL_TASK_PRIORITIES)[number];

export const TRAVEL_TASK_STATUSES = ["pending", "completed", "dismissed"] as const;
export type TravelTaskStatus = (typeof TRAVEL_TASK_STATUSES)[number];

export const TRAVEL_TASK_KIND_LABELS: Record<TravelTaskKind, string> = {
  quote_followup: "Propuesta sin respuesta",
  payment_due: "Vencimiento de depósito / pago",
  departure_prep: "Preparación de salida",
  passport_expiry: "Pasaporte por vencer",
  manual: "Tarea manual",
};

export const travelOpsSettingsSchema = z.object({
  quoteFollowupDays: z.coerce.number().int().min(1).max(60).default(3),
  paymentNoticeDays: z.coerce.number().int().min(0).max(60).default(3),
  emailAlertsEnabled: z.boolean().default(false),
  alertRecipientEmail: z
    .string()
    .trim()
    .email("Ingresa un correo válido")
    .optional()
    .or(z.literal(""))
    .nullable(),
});

export type TravelOpsSettings = {
  quoteFollowupDays: number;
  paymentNoticeDays: number;
  emailAlertsEnabled: boolean;
  alertRecipientEmail: string | null;
};

export const DEFAULT_TRAVEL_OPS_SETTINGS: TravelOpsSettings = {
  quoteFollowupDays: 3,
  paymentNoticeDays: 3,
  emailAlertsEnabled: false,
  alertRecipientEmail: null,
};

export function normalizeTravelOpsSettings(raw: unknown): TravelOpsSettings {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_TRAVEL_OPS_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const qDays =
    typeof obj.quoteFollowupDays === "number" && Number.isFinite(obj.quoteFollowupDays)
      ? Math.max(1, Math.min(60, Math.trunc(obj.quoteFollowupDays)))
      : DEFAULT_TRAVEL_OPS_SETTINGS.quoteFollowupDays;
  const pDays =
    typeof obj.paymentNoticeDays === "number" && Number.isFinite(obj.paymentNoticeDays)
      ? Math.max(0, Math.min(60, Math.trunc(obj.paymentNoticeDays)))
      : DEFAULT_TRAVEL_OPS_SETTINGS.paymentNoticeDays;
  const emailAlertsEnabled = Boolean(obj.emailAlertsEnabled);
  const rawEmail =
    typeof obj.alertRecipientEmail === "string" ? obj.alertRecipientEmail.trim() : "";

  return {
    quoteFollowupDays: qDays,
    paymentNoticeDays: pDays,
    emailAlertsEnabled,
    alertRecipientEmail: rawEmail || null,
  };
}

export function extractTravelOpsSettings(
  metadata: string | null | undefined
): TravelOpsSettings {
  const obj = parseOrgMetadataObject(metadata);
  return normalizeTravelOpsSettings(obj.travelOps);
}

export function mergeTravelOpsMetadata(
  existingMetadata: string | null | undefined,
  patch: Partial<TravelOpsSettings>
): string {
  const obj = parseOrgMetadataObject(existingMetadata);
  const current = normalizeTravelOpsSettings(obj.travelOps);
  obj.travelOps = normalizeTravelOpsSettings({ ...current, ...patch });
  return JSON.stringify(obj);
}

/**
 * Pure helper to determine whether a quote needs a follow-up task.
 */
export function evaluateQuoteFollowup(params: {
  status: string;
  isBooking: boolean;
  updatedAtMs: number;
  nowMs: number;
  followupDays: number;
}): { needsFollowup: boolean; daysSilent: number; priority: TravelTaskPriority } {
  const openStatuses = new Set(["draft", "sent", "viewed"]);
  if (params.isBooking || !openStatuses.has(params.status)) {
    return { needsFollowup: false, daysSilent: 0, priority: "normal" };
  }
  const daysSilent = Math.floor((params.nowMs - params.updatedAtMs) / 86_400_000);
  if (daysSilent < params.followupDays) {
    return { needsFollowup: false, daysSilent, priority: "normal" };
  }
  const priority: TravelTaskPriority =
    daysSilent >= params.followupDays * 2 ? "urgent" : "high";
  return { needsFollowup: true, daysSilent, priority };
}

/**
 * Pure helper to determine whether a scheduled installment/deposit needs a reminder task.
 */
export function evaluateInstallmentDue(params: {
  dueDate: string;
  status: string;
  todayIso: string;
  noticeDays: number;
}): { needsReminder: boolean; isOverdue: boolean; daysDiff: number; priority: TravelTaskPriority } {
  if (params.status === "paid") {
    return { needsReminder: false, isOverdue: false, daysDiff: 0, priority: "normal" };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.dueDate)) {
    return { needsReminder: false, isOverdue: false, daysDiff: 0, priority: "normal" };
  }
  const dueMs = Date.parse(`${params.dueDate}T00:00:00Z`);
  const todayMs = Date.parse(`${params.todayIso}T00:00:00Z`);
  if (!Number.isFinite(dueMs) || !Number.isFinite(todayMs)) {
    return { needsReminder: false, isOverdue: false, daysDiff: 0, priority: "normal" };
  }
  const daysDiff = Math.round((dueMs - todayMs) / 86_400_000);
  if (daysDiff > params.noticeDays) {
    return { needsReminder: false, isOverdue: false, daysDiff, priority: "normal" };
  }
  const isOverdue = daysDiff < 0;
  const priority: TravelTaskPriority = isOverdue || daysDiff === 0 ? "urgent" : "high";
  return { needsReminder: true, isOverdue, daysDiff, priority };
}
