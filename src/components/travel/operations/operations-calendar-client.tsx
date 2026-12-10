"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  List,
  Loader2,
  MessageSquare,
  Package,
  Plane,
  User,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  CALENDAR_EVENT_TYPE_LABELS,
  getMonthDateRange,
  type OperationalCalendarEvent,
  type OperationalCalendarEventType,
} from "@/lib/travel/calendar";

const MONTH_NAMES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const TYPE_STYLE: Record<
  OperationalCalendarEventType,
  { pill: string; dot: string; border: string }
> = {
  trip_departure: {
    pill: "bg-sky-500/15 text-sky-700 border-sky-500/30",
    dot: "bg-sky-500",
    border: "border-l-sky-500",
  },
  package_departure: {
    pill: "bg-purple-500/15 text-purple-700 border-purple-500/30",
    dot: "bg-purple-500",
    border: "border-l-purple-500",
  },
  payment_due: {
    pill: "bg-amber-500/15 text-amber-700 border-amber-500/30",
    dot: "bg-amber-500",
    border: "border-l-amber-500",
  },
  task: {
    pill: "bg-rose-500/15 text-rose-700 border-rose-500/30",
    dot: "bg-rose-500",
    border: "border-l-rose-500",
  },
};

function TypeIcon({
  type,
  className = "h-3.5 w-3.5",
}: {
  type: OperationalCalendarEventType;
  className?: string;
}) {
  if (type === "trip_departure") return <Plane className={className} />;
  if (type === "package_departure") return <Package className={className} />;
  if (type === "payment_due") return <Wallet className={className} />;
  return <Bell className={className} />;
}

export function OperationsCalendarClient({
  initialYear,
  initialMonth,
  initialTodayIso,
  initialEvents,
  initialCounts,
}: {
  initialYear: number;
  initialMonth: number;
  initialTodayIso: string;
  initialEvents: OperationalCalendarEvent[];
  initialCounts: {
    tripDepartures: number;
    packageDepartures: number;
    paymentsDue: number;
    tasks: number;
    overdue: number;
  };
}) {
  const { toast } = useToast();

  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [events, setEvents] = useState<OperationalCalendarEvent[]>(initialEvents);
  const [counts, setCounts] = useState(initialCounts);
  const [loading, setLoading] = useState(false);

  const [viewMode, setViewMode] = useState<"month" | "list">("month");
  const [selectedDate, setSelectedDate] = useState<string>(initialTodayIso);
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [activeTypes, setActiveTypes] = useState<Set<OperationalCalendarEventType>>(
    () =>
      new Set<OperationalCalendarEventType>([
        "trip_departure",
        "package_departure",
        "payment_due",
        "task",
      ])
  );

  async function loadMonth(nextYear: number, nextMonth: number) {
    setYear(nextYear);
    setMonth(nextMonth);
    setLoading(true);
    try {
      const range = getMonthDateRange(nextYear, nextMonth);
      const res = await fetch(
        `/api/travel/operations/calendar?from=${range.from}&to=${range.to}`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error("No se pudo cargar el calendario operativo");
      const data = await res.json();
      setEvents(data.events ?? []);
      if (data.counts) setCounts(data.counts);
      setSelectedDate(
        initialTodayIso >= range.from && initialTodayIso <= range.to
          ? initialTodayIso
          : range.from
      );
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Error cargando calendario",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }

  function handlePrevMonth() {
    const nextMonth = month === 1 ? 12 : month - 1;
    const nextYear = month === 1 ? year - 1 : year;
    void loadMonth(nextYear, nextMonth);
  }

  function handleNextMonth() {
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    void loadMonth(nextYear, nextMonth);
  }

  function handleGoToday() {
    const [yStr, mStr] = initialTodayIso.split("-");
    void loadMonth(Number(yStr), Number(mStr));
    setSelectedDate(initialTodayIso);
  }

  function toggleType(type: OperationalCalendarEventType) {
    setActiveTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  }

  async function handleCompleteTask(taskId: string) {
    try {
      const res = await fetch(`/api/travel/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed" }),
      });
      if (!res.ok) throw new Error("No se pudo completar la tarea");
      setEvents((prev) => prev.filter((e) => e.taskId !== taskId));
      setCounts((prev) => ({ ...prev, tasks: Math.max(0, prev.tasks - 1) }));
      toast("Tarea completada", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Error al completar tarea", "error");
    }
  }

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (!activeTypes.has(ev.type)) return false;
      if (onlyOverdue && !ev.isOverdue && ev.date !== initialTodayIso) return false;
      return true;
    });
  }, [events, activeTypes, onlyOverdue, initialTodayIso]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, OperationalCalendarEvent[]>();
    for (const ev of filteredEvents) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [filteredEvents]);

  // Celdas del mes (lunes a domingo)
  const calendarCells = useMemo(() => {
    const { daysInMonth } = getMonthDateRange(year, month);
    const firstDowUtc = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0=Dom..6=Sab
    const leadingBlanks = firstDowUtc === 0 ? 6 : firstDowUtc - 1;
    const cells: { iso: string | null; day: number | null }[] = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ iso: null, day: null });
    }
    const mm = String(month).padStart(2, "0");
    for (let d = 1; d <= daysInMonth; d++) {
      const dd = String(d).padStart(2, "0");
      cells.push({ iso: `${year}-${mm}-${dd}`, day: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ iso: null, day: null });
    }
    return cells;
  }, [year, month]);

  const selectedDayEvents = eventsByDate.get(selectedDate) ?? [];

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-background">
      {/* Cabecera */}
      <div className="border-b border-border bg-card px-4 py-4 sm:px-6">
        <div className="mx-auto max-w-7xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-5 w-5 text-brand" />
                <h1 className="text-lg font-bold tracking-tight text-foreground">
                  Calendario Operativo
                </h1>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Salidas próximas, vencimientos de pagos y tareas pendientes de toda la temporada en una sola vista.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                  title="Mes anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[140px] px-2 text-center text-xs font-bold text-foreground">
                  {MONTH_NAMES[month - 1]} {year}
                </span>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                  title="Mes siguiente"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <Button variant="outline" size="sm" onClick={handleGoToday} className="text-xs">
                Hoy
              </Button>

              <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("month")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                    viewMode === "month"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground"
                  }`}
                >
                  <CalendarIcon className="h-3.5 w-3.5" />
                  Mes
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                    viewMode === "list"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground"
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  Agenda
                </button>
              </div>
            </div>
          </div>

          {/* KPIs del mes */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="rounded-xl border border-sky-500/20 bg-sky-500/5 px-3 py-2">
              <div className="text-[10px] font-bold uppercase text-sky-700">
                Salidas viajes
              </div>
              <div className="text-lg font-black text-sky-700">
                {counts.tripDepartures}
              </div>
            </div>
            <div className="rounded-xl border border-purple-500/20 bg-purple-500/5 px-3 py-2">
              <div className="text-[10px] font-bold uppercase text-purple-700">
                Salidas paquetes
              </div>
              <div className="text-lg font-black text-purple-700">
                {counts.packageDepartures}
              </div>
            </div>
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-3 py-2">
              <div className="text-[10px] font-bold uppercase text-amber-700">
                Pagos / Depósitos
              </div>
              <div className="text-lg font-black text-amber-700">
                {counts.paymentsDue}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-muted/20 px-3 py-2">
              <div className="text-[10px] font-bold uppercase text-muted-foreground">
                Tareas pendientes
              </div>
              <div className="text-lg font-black text-foreground">{counts.tasks}</div>
            </div>
            <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 px-3 py-2">
              <div className="text-[10px] font-bold uppercase text-rose-600">
                Vencidos
              </div>
              <div className="text-lg font-black text-rose-600">{counts.overdue}</div>
            </div>
          </div>

          {/* Filtros de categoría */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  "trip_departure",
                  "package_departure",
                  "payment_due",
                  "task",
                ] as OperationalCalendarEventType[]
              ).map((type) => {
                const active = activeTypes.has(type);
                const style = TYPE_STYLE[type];
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => toggleType(type)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      active
                        ? style.pill
                        : "border-border bg-background text-muted-foreground opacity-60"
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                    {CALENDAR_EVENT_TYPE_LABELS[type]}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setOnlyOverdue((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                onlyOverdue
                  ? "border-rose-500/40 bg-rose-500/15 text-rose-600"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              <AlertTriangle className="h-3 w-3" />
              Solo vencidos / hoy
            </button>
          </div>
        </div>
      </div>

      {/* Cuerpo principal */}
      <div className="mx-auto w-full max-w-7xl p-4 sm:p-6">
        {loading ? (
          <div className="flex items-center justify-center py-20 gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-brand" />
            Cargando temporada...
          </div>
        ) : viewMode === "month" ? (
          <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
            {/* Rejilla mensual */}
            <div className="xl:col-span-3 rounded-xl border border-border bg-card overflow-hidden">
              <div className="grid grid-cols-7 border-b border-border bg-muted/30">
                {WEEKDAYS.map((dayName) => (
                  <div
                    key={dayName}
                    className="py-2 text-center text-[11px] font-bold uppercase text-muted-foreground"
                  >
                    {dayName}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-border/70">
                {calendarCells.map((cell, idx) => {
                  if (!cell.iso || cell.day === null) {
                    return (
                      <div
                        key={`blank-${idx}`}
                        className="min-h-[96px] bg-muted/10 p-1.5"
                      />
                    );
                  }
                  const dayEvents = eventsByDate.get(cell.iso) ?? [];
                  const isToday = cell.iso === initialTodayIso;
                  const isSelected = cell.iso === selectedDate;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => setSelectedDate(cell.iso!)}
                      className={`min-h-[96px] p-1.5 text-left align-top transition-colors flex flex-col gap-1 ${
                        isSelected
                          ? "bg-brand/5 ring-1 ring-inset ring-brand"
                          : "hover:bg-accent/40"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                            isToday
                              ? "bg-brand text-white"
                              : "text-foreground"
                          }`}
                        >
                          {cell.day}
                        </span>
                        {dayEvents.length > 0 && (
                          <span className="text-[10px] font-semibold text-muted-foreground">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 w-full">
                        {dayEvents.slice(0, 3).map((ev) => (
                          <div
                            key={ev.id}
                            className={`truncate rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                              ev.isOverdue
                                ? "bg-rose-500/15 text-rose-700 border-rose-500/30"
                                : TYPE_STYLE[ev.type].pill
                            }`}
                            title={ev.title}
                          >
                            {ev.title}
                          </div>
                        ))}
                        {dayEvents.length > 3 && (
                          <div className="text-[10px] font-semibold text-muted-foreground pl-1">
                            +{dayEvents.length - 3} más
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Panel lateral del día seleccionado */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-3 h-fit">
              <div className="border-b border-border pb-2.5">
                <div className="text-[11px] font-bold uppercase text-muted-foreground">
                  Detalle del día
                </div>
                <div className="text-base font-extrabold text-foreground">
                  {selectedDate}
                  {selectedDate === initialTodayIso ? " · Hoy" : ""}
                </div>
              </div>

              {selectedDayEvents.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">
                  Sin salidas, pagos ni tareas programadas para este día.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedDayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className={`rounded-lg border border-border border-l-4 ${TYPE_STYLE[ev.type].border} bg-background p-3 space-y-1.5`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-muted-foreground">
                          <TypeIcon type={ev.type} className="h-3 w-3" />
                          {CALENDAR_EVENT_TYPE_LABELS[ev.type]}
                        </span>
                        {ev.isOverdue && (
                          <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-600">
                            Vencido
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold text-foreground">{ev.title}</div>
                      {ev.subtitle && (
                        <div className="text-[11px] text-muted-foreground">
                          {ev.subtitle}
                        </div>
                      )}
                      {ev.amountLabel && (
                        <div className="text-xs font-extrabold text-amber-700">
                          {ev.amountLabel}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Link
                          href={ev.href}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Abrir
                        </Link>
                        {ev.contactId && (
                          <>
                            <Link
                              href={`/contacts/${ev.contactId}`}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-foreground hover:underline"
                            >
                              <User className="h-3 w-3" />
                              Ficha 360°
                            </Link>
                            <Link
                              href={`/inbox?contact=${ev.contactId}`}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:underline"
                            >
                              <MessageSquare className="h-3 w-3" />
                              Chat
                            </Link>
                          </>
                        )}
                        {ev.taskId && (
                          <button
                            type="button"
                            onClick={() => void handleCompleteTask(ev.taskId!)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:underline"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Completar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Vista Agenda / Lista cronológica */
          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            {filteredEvents.length === 0 ? (
              <p className="text-xs text-muted-foreground py-12 text-center">
                No hay eventos operativos en {MONTH_NAMES[month - 1]} {year} con los filtros seleccionados.
              </p>
            ) : (
              filteredEvents.map((ev) => (
                <div
                  key={ev.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border border-l-4 ${TYPE_STYLE[ev.type].border} bg-background p-3.5`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-foreground">
                        {ev.date}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${TYPE_STYLE[ev.type].pill}`}
                      >
                        <TypeIcon type={ev.type} className="h-3 w-3" />
                        {CALENDAR_EVENT_TYPE_LABELS[ev.type]}
                      </span>
                      {ev.isOverdue && (
                        <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-600">
                          Vencido
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-bold text-foreground">{ev.title}</div>
                    {ev.subtitle && (
                      <div className="text-xs text-muted-foreground">{ev.subtitle}</div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {ev.amountLabel && (
                      <span className="text-sm font-extrabold text-amber-700 mr-2">
                        {ev.amountLabel}
                      </span>
                    )}
                    {ev.taskId && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleCompleteTask(ev.taskId!)}
                        className="h-8 gap-1 text-xs text-emerald-600 border-emerald-500/30"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Completar
                      </Button>
                    )}
                    <Link href={ev.href}>
                      <Button size="sm" variant="outline" className="h-8 text-xs">
                        Abrir
                      </Button>
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
