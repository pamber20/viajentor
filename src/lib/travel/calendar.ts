export const CALENDAR_EVENT_TYPES = [
  "trip_departure",
  "package_departure",
  "payment_due",
  "task",
] as const;

export type OperationalCalendarEventType = (typeof CALENDAR_EVENT_TYPES)[number];

export const CALENDAR_EVENT_TYPE_LABELS: Record<OperationalCalendarEventType, string> = {
  trip_departure: "Salida de viaje",
  package_departure: "Salida de paquete",
  payment_due: "Vencimiento de pago",
  task: "Tarea / Seguimiento",
};

export interface OperationalCalendarEvent {
  id: string;
  type: OperationalCalendarEventType;
  /** Fecha principal YYYY-MM-DD donde se ubica en el calendario. */
  date: string;
  endDate?: string | null;
  title: string;
  subtitle?: string | null;
  amountLabel?: string | null;
  priority: "low" | "normal" | "high" | "urgent";
  isOverdue: boolean;
  href: string;
  contactId?: string | null;
  quoteId?: string | null;
  taskId?: string | null;
}

/**
 * Returns the first and last ISO date (`YYYY-MM-DD`) of a given year/month (1-based month).
 */
export function getMonthDateRange(year: number, month1Based: number): {
  from: string;
  to: string;
  daysInMonth: number;
} {
  const safeMonth = Math.max(1, Math.min(12, Math.trunc(month1Based)));
  const daysInMonth = new Date(Date.UTC(year, safeMonth, 0)).getUTCDate();
  const mm = String(safeMonth).padStart(2, "0");
  const dd = String(daysInMonth).padStart(2, "0");
  return {
    from: `${year}-${mm}-01`,
    to: `${year}-${mm}-${dd}`,
    daysInMonth,
  };
}

/**
 * Checks whether an ISO date (`YYYY-MM-DD`) falls within `[from, to]` inclusive.
 */
export function isIsoDateInRange(
  date: string | null | undefined,
  from: string,
  to: string
): boolean {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  return date >= from && date <= to;
}

/**
 * Sorts calendar events chronologically by date, then by priority (urgent first).
 */
export function sortCalendarEvents(
  events: OperationalCalendarEvent[]
): OperationalCalendarEvent[] {
  const rank: Record<OperationalCalendarEvent["priority"], number> = {
    urgent: 0,
    high: 1,
    normal: 2,
    low: 3,
  };
  return [...events].sort((a, b) => {
    const byDate = a.date.localeCompare(b.date);
    if (byDate !== 0) return byDate;
    return rank[a.priority] - rank[b.priority];
  });
}
