import { describe, expect, it } from "vitest";
import {
  DEFAULT_TRAVEL_OPS_SETTINGS,
  evaluateInstallmentDue,
  evaluateQuoteFollowup,
  extractTravelOpsSettings,
  mergeTravelOpsMetadata,
} from "@/lib/travel/tasks";
import { buildTravelTasksAlertEmailTemplate } from "@/server/email/templates";

describe("Recordatorios y seguimiento automático (Fase 2)", () => {
  it("persiste y normaliza TravelOpsSettings con alertas por correo activables/desactivables", () => {
    expect(extractTravelOpsSettings(null)).toEqual(DEFAULT_TRAVEL_OPS_SETTINGS);

    const meta = mergeTravelOpsMetadata(JSON.stringify({ branding: { name: "Viajentor" } }), {
      quoteFollowupDays: 5,
      paymentNoticeDays: 2,
      emailAlertsEnabled: true,
      alertRecipientEmail: "asesor@viajentor.com",
    });

    const parsed = JSON.parse(meta);
    expect(parsed.branding.name).toBe("Viajentor");
    expect(extractTravelOpsSettings(meta)).toEqual({
      quoteFollowupDays: 5,
      paymentNoticeDays: 2,
      emailAlertsEnabled: true,
      alertRecipientEmail: "asesor@viajentor.com",
    });

    const disabled = mergeTravelOpsMetadata(meta, { emailAlertsEnabled: false });
    expect(extractTravelOpsSettings(disabled).emailAlertsEnabled).toBe(false);
  });

  it("detecta propuestas sin respuesta y escala prioridad cuando duplica el umbral", () => {
    const now = Date.parse("2026-12-09T15:00:00Z");

    // Solo 1 día sin respuesta (umbral 3) -> no genera tarea
    expect(
      evaluateQuoteFollowup({
        status: "sent",
        isBooking: false,
        updatedAtMs: Date.parse("2026-12-08T15:00:00Z"),
        nowMs: now,
        followupDays: 3,
      }).needsFollowup
    ).toBe(false);

    // 4 días sin respuesta -> prioridad high
    const high = evaluateQuoteFollowup({
      status: "sent",
      isBooking: false,
      updatedAtMs: Date.parse("2026-12-05T15:00:00Z"),
      nowMs: now,
      followupDays: 3,
    });
    expect(high.needsFollowup).toBe(true);
    expect(high.priority).toBe("high");

    // 7 días sin respuesta (>= 3*2) -> prioridad urgent
    const urgent = evaluateQuoteFollowup({
      status: "viewed",
      isBooking: false,
      updatedAtMs: Date.parse("2026-12-02T15:00:00Z"),
      nowMs: now,
      followupDays: 3,
    });
    expect(urgent.needsFollowup).toBe(true);
    expect(urgent.priority).toBe("urgent");

    // Ya convertida a reserva -> no genera seguimiento de propuesta
    expect(
      evaluateQuoteFollowup({
        status: "accepted",
        isBooking: true,
        updatedAtMs: Date.parse("2026-11-01T15:00:00Z"),
        nowMs: now,
        followupDays: 3,
      }).needsFollowup
    ).toBe(false);
  });

  it("detecta depósitos y cuotas por vencer o vencidas, ignorando pagadas", () => {
    const today = "2026-12-09";

    // Pagada -> ignorada
    expect(
      evaluateInstallmentDue({
        dueDate: "2026-12-01",
        status: "paid",
        todayIso: today,
        noticeDays: 3,
      }).needsReminder
    ).toBe(false);

    // Lejana (en 10 días, aviso 3 días antes) -> aún no
    expect(
      evaluateInstallmentDue({
        dueDate: "2026-12-19",
        status: "pending",
        todayIso: today,
        noticeDays: 3,
      }).needsReminder
    ).toBe(false);

    // Próxima (en 2 días) -> high
    const soon = evaluateInstallmentDue({
      dueDate: "2026-12-11",
      status: "pending",
      todayIso: today,
      noticeDays: 3,
    });
    expect(soon.needsReminder).toBe(true);
    expect(soon.isOverdue).toBe(false);
    expect(soon.priority).toBe("high");

    // Vencida -> urgent
    const overdue = evaluateInstallmentDue({
      dueDate: "2026-12-05",
      status: "partial",
      todayIso: today,
      noticeDays: 3,
    });
    expect(overdue.needsReminder).toBe(true);
    expect(overdue.isOverdue).toBe(true);
    expect(overdue.priority).toBe("urgent");
  });

  it("construye plantilla HTML de alertas de seguimiento", () => {
    const tpl = buildTravelTasksAlertEmailTemplate({
      agencyName: "Viajentor",
      tasks: [
        {
          title: "Pago vencido: Depósito Inicial · Ricardo",
          description: "COT-2026-0001 — Valor: $500.000",
          dueDate: "2026-12-05",
          kindLabel: "Vencimiento de depósito / pago",
          priority: "urgent",
        },
      ],
    });
    expect(tpl.subject).toContain("(1)");
    expect(tpl.html).toContain("Depósito Inicial");
    expect(tpl.text).toContain("2026-12-05");
  });
});
