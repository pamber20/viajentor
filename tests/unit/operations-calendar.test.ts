import { describe, expect, it } from "vitest";
import {
  getMonthDateRange,
  isIsoDateInRange,
  sortCalendarEvents,
  type OperationalCalendarEvent,
} from "@/lib/travel/calendar";

describe("Calendario Operativo (Fase 3)", () => {
  it("calcula el rango exacto de un mes incluyendo años bisiestos", () => {
    expect(getMonthDateRange(2026, 12)).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
      daysInMonth: 31,
    });
    expect(getMonthDateRange(2028, 2)).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
      daysInMonth: 29,
    });
  });

  it("filtra fechas ISO dentro de un rango inclusivo", () => {
    expect(isIsoDateInRange("2027-05-01", "2027-05-01", "2027-05-31")).toBe(true);
    expect(isIsoDateInRange("2027-05-31", "2027-05-01", "2027-05-31")).toBe(true);
    expect(isIsoDateInRange("2027-06-01", "2027-05-01", "2027-05-31")).toBe(false);
    expect(isIsoDateInRange(null, "2027-05-01", "2027-05-31")).toBe(false);
  });

  it("ordena eventos cronológicamente y prioriza urgentes dentro del mismo día", () => {
    const events: OperationalCalendarEvent[] = [
      {
        id: "e1",
        type: "trip_departure",
        date: "2027-05-10",
        title: "Salida Cancún",
        priority: "normal",
        isOverdue: false,
        href: "/trips",
      },
      {
        id: "e2",
        type: "payment_due",
        date: "2027-05-10",
        title: "Pago vencido",
        priority: "urgent",
        isOverdue: true,
        href: "/payments",
      },
      {
        id: "e3",
        type: "task",
        date: "2027-05-03",
        title: "Seguimiento propuesta",
        priority: "high",
        isOverdue: false,
        href: "/tasks",
      },
    ];

    const sorted = sortCalendarEvents(events);
    expect(sorted.map((e) => e.id)).toEqual(["e3", "e2", "e1"]);
  });
});
