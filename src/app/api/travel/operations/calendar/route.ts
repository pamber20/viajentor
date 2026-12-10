import { apiError, withAuth } from "@/lib/api";
import { getMonthDateRange } from "@/lib/travel/calendar";
import { getTodayIsoDate } from "@/lib/travel/departures";
import { getOperationalCalendarEvents } from "@/server/travel/calendar";

export const dynamic = "force-dynamic";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const GET = withAuth(async (session, req: Request) => {
  const url = new URL(req.url);
  const today = getTodayIsoDate();
  const [yStr, mStr] = today.split("-");
  const defaultRange = getMonthDateRange(Number(yStr), Number(mStr));

  const from = url.searchParams.get("from") || defaultRange.from;
  const to = url.searchParams.get("to") || defaultRange.to;

  if (!ISO_DATE_RE.test(from) || !ISO_DATE_RE.test(to) || to < from) {
    return apiError(400, "invalid_range", "Rango de fechas inválido (use YYYY-MM-DD)");
  }

  const result = await getOperationalCalendarEvents({
    organizationId: session.organizationId,
    from,
    to,
  });

  return Response.json(result, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
});
