import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { scoped } from "@/lib/db/tenant";
import {
  isIsoDateInRange,
  sortCalendarEvents,
  type OperationalCalendarEvent,
} from "@/lib/travel/calendar";
import {
  getTodayIsoDate,
  resolvePackageDepartures,
} from "@/lib/travel/departures";
import { formatCurrency } from "@/lib/travel/pricing";
import type {
  TravelCurrency,
  TravelInstallment,
  TravelPackageDeparture,
} from "@/lib/travel/types";
import { syncAutomatedTasks } from "@/server/travel/tasks";

export async function getOperationalCalendarEvents(params: {
  organizationId: string;
  from: string;
  to: string;
}): Promise<{
  events: OperationalCalendarEvent[];
  todayIso: string;
  counts: {
    tripDepartures: number;
    packageDepartures: number;
    paymentsDue: number;
    tasks: number;
    overdue: number;
  };
}> {
  const { organizationId, from, to } = params;
  const todayIso = getTodayIsoDate();

  // Sincronizar tareas automáticas (con throttle interno) antes de leer el calendario
  await syncAutomatedTasks(organizationId).catch(() => {});

  const db = getDb();
  const [quotes, packages, tasks] = await Promise.all([
    db
      .select({
        id: schema.travelQuote.id,
        contactId: schema.travelQuote.contactId,
        quoteNumber: schema.travelQuote.quoteNumber,
        bookingNumber: schema.travelQuote.bookingNumber,
        clientName: schema.travelQuote.clientName,
        destination: schema.travelQuote.destination,
        startDate: schema.travelQuote.startDate,
        endDate: schema.travelQuote.endDate,
        passengers: schema.travelQuote.passengers,
        childPassengers: schema.travelQuote.childPassengers,
        currency: schema.travelQuote.currency,
        status: schema.travelQuote.status,
        isBooking: schema.travelQuote.isBooking,
        bookingStatus: schema.travelQuote.bookingStatus,
        amortizationSchedule: schema.travelQuote.amortizationSchedule,
      })
      .from(schema.travelQuote)
      .where(scoped(schema.travelQuote.organizationId, organizationId)),
    db
      .select({
        id: schema.travelPackage.id,
        title: schema.travelPackage.title,
        destination: schema.travelPackage.destination,
        startDate: schema.travelPackage.startDate,
        endDate: schema.travelPackage.endDate,
        nights: schema.travelPackage.nights,
        departures: schema.travelPackage.departures,
        status: schema.travelPackage.status,
      })
      .from(schema.travelPackage)
      .where(
        scoped(
          schema.travelPackage.organizationId,
          organizationId,
          eq(schema.travelPackage.status, "active")
        )
      ),
    db
      .select()
      .from(schema.travelTask)
      .where(
        scoped(
          schema.travelTask.organizationId,
          organizationId,
          and(eq(schema.travelTask.status, "pending"))
        )
      ),
  ]);

  const events: OperationalCalendarEvent[] = [];

  // 1) Salidas de viajes confirmados + 2) Vencimientos de pagos/depósitos
  for (const q of quotes) {
    const isRejectedOrExpired = q.status === "rejected" || q.status === "expired";
    const isCancelledBooking = q.bookingStatus === "cancelled";

    if (
      q.isBooking &&
      !isCancelledBooking &&
      isIsoDateInRange(q.startDate, from, to)
    ) {
      const childPax = q.childPassengers ?? 0;
      const pax = `${q.passengers} ad.${childPax > 0 ? ` + ${childPax} niñ.` : ""}`;
      events.push({
        id: `trip_${q.id}`,
        type: "trip_departure",
        date: q.startDate!,
        endDate: q.endDate,
        title: `Salida: ${q.destination} · ${q.clientName}`,
        subtitle: `${q.bookingNumber || q.quoteNumber} · ${pax}${q.endDate ? ` · Regreso ${q.endDate}` : ""}`,
        priority: q.startDate === todayIso ? "high" : "normal",
        isOverdue: false,
        href: `/trips?id=${q.id}`,
        contactId: q.contactId,
        quoteId: q.id,
      });
    }

    if (!isRejectedOrExpired && !isCancelledBooking) {
      const schedule = (q.amortizationSchedule ?? []) as TravelInstallment[];
      for (const inst of schedule) {
        if (!inst?.dueDate || inst.status === "paid") continue;
        if (!isIsoDateInRange(inst.dueDate, from, to)) continue;
        const isOverdue = inst.dueDate < todayIso;
        const amountLabel = formatCurrency(
          Number(inst.amount ?? 0),
          (q.currency as TravelCurrency) || "COP"
        );
        events.push({
          id: `pay_${q.id}_${inst.id}`,
          type: "payment_due",
          date: inst.dueDate,
          title: `${inst.code || "Cuota / Depósito"} · ${q.clientName}`,
          subtitle: `${q.bookingNumber || q.quoteNumber} · ${q.destination}`,
          amountLabel,
          priority: isOverdue || inst.dueDate === todayIso ? "urgent" : "high",
          isOverdue,
          href: q.isBooking ? `/payments` : `/quotes`,
          contactId: q.contactId,
          quoteId: q.id,
        });
      }
    }
  }

  // 3) Salidas de paquetes turísticos activos
  for (const pkg of packages) {
    const deps = resolvePackageDepartures({
      startDate: pkg.startDate,
      endDate: pkg.endDate,
      nights: pkg.nights,
      departures: (pkg.departures ?? []) as TravelPackageDeparture[],
      status: pkg.status,
    });
    for (const dep of deps) {
      if (dep.status === "closed") continue;
      if (isIsoDateInRange(dep.startDate, from, to)) {
        const spotsText =
          dep.spots !== null && dep.spots !== undefined ? ` · ${dep.spots} cupos` : "";
        const deadlineText = dep.bookingDeadline
          ? ` · Vence venta: ${dep.bookingDeadline}`
          : "";
        events.push({
          id: `pkg_${pkg.id}_${dep.id}`,
          type: "package_departure",
          date: dep.startDate,
          endDate: dep.endDate,
          title: `Paquete: ${pkg.title}`,
          subtitle: `${pkg.destination}${spotsText}${deadlineText}`,
          priority: "normal",
          isOverdue: false,
          href: "/packages",
        });
      }
    }
  }

  // 4) Tareas y recordatorios pendientes
  for (const t of tasks) {
    if (!isIsoDateInRange(t.dueDate, from, to)) continue;
    const isOverdue = t.dueDate < todayIso;
    events.push({
      id: `tsk_${t.id}`,
      type: "task",
      date: t.dueDate,
      title: t.title,
      subtitle: t.description,
      priority: isOverdue ? "urgent" : (t.priority as OperationalCalendarEvent["priority"]),
      isOverdue,
      href: "/tasks",
      contactId: t.contactId,
      quoteId: t.quoteId,
      taskId: t.id,
    });
  }

  const sorted = sortCalendarEvents(events);

  return {
    events: sorted,
    todayIso,
    counts: {
      tripDepartures: sorted.filter((e) => e.type === "trip_departure").length,
      packageDepartures: sorted.filter((e) => e.type === "package_departure").length,
      paymentsDue: sorted.filter((e) => e.type === "payment_due").length,
      tasks: sorted.filter((e) => e.type === "task").length,
      overdue: sorted.filter((e) => e.isOverdue).length,
    },
  };
}
