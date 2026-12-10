import { requireSession } from "@/lib/auth/session";
import { getMonthDateRange } from "@/lib/travel/calendar";
import { getTodayIsoDate } from "@/lib/travel/departures";
import { getOperationalCalendarEvents } from "@/server/travel/calendar";
import { OperationsCalendarClient } from "@/components/travel/operations/operations-calendar-client";

export const dynamic = "force-dynamic";

export default async function OperationsCalendarPage() {
  const session = await requireSession();
  const todayIso = getTodayIsoDate();
  const [yearStr, monthStr] = todayIso.split("-");
  const initialYear = Number(yearStr);
  const initialMonth = Number(monthStr);
  const range = getMonthDateRange(initialYear, initialMonth);

  const initialData = await getOperationalCalendarEvents({
    organizationId: session.organizationId,
    from: range.from,
    to: range.to,
  });

  return (
    <OperationsCalendarClient
      initialYear={initialYear}
      initialMonth={initialMonth}
      initialTodayIso={todayIso}
      initialEvents={initialData.events}
      initialCounts={initialData.counts}
    />
  );
}
