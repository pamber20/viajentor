"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { getTodayIsoDate } from "@/lib/travel/departures";
import {
  TRAVEL_TASK_KIND_LABELS,
  type TravelOpsSettings,
  type TravelTaskKind,
  type TravelTaskPriority,
  type TravelTaskStatus,
} from "@/lib/travel/tasks";
import type { TravelTaskDto } from "@/server/travel/tasks";

const PRIORITY_BADGE: Record<
  TravelTaskPriority,
  { label: string; className: string }
> = {
  urgent: {
    label: "Urgente",
    className: "bg-rose-500/10 text-rose-600 border-rose-500/20",
  },
  high: {
    label: "Alta",
    className: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  },
  normal: {
    label: "Normal",
    className: "bg-sky-500/10 text-sky-600 border-sky-500/20",
  },
  low: {
    label: "Baja",
    className: "bg-muted text-muted-foreground border-border",
  },
};

export function TasksClient({
  initialTasks,
  initialSettings,
  canManageSettings,
}: {
  initialTasks: TravelTaskDto[];
  initialSettings: TravelOpsSettings;
  canManageSettings: boolean;
}) {
  const { toast } = useToast();
  const todayIso = getTodayIsoDate();

  const [tasks, setTasks] = useState<TravelTaskDto[]>(initialTasks);
  const [settings, setSettings] = useState<TravelOpsSettings>(initialSettings);

  const [statusFilter, setStatusFilter] = useState<TravelTaskStatus | "all">("pending");
  const [kindFilter, setKindFilter] = useState<TravelTaskKind | "all">("all");
  const [syncing, setSyncing] = useState(false);

  // Modal nueva tarea manual
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newDueDate, setNewDueDate] = useState(todayIso);
  const [newPriority, setNewPriority] = useState<TravelTaskPriority>("normal");
  const [creating, setCreating] = useState(false);

  // Panel de reglas y alertas SMTP
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quoteFollowupDays, setQuoteFollowupDays] = useState(
    initialSettings.quoteFollowupDays
  );
  const [paymentNoticeDays, setPaymentNoticeDays] = useState(
    initialSettings.paymentNoticeDays
  );
  const [emailAlertsEnabled, setEmailAlertsEnabled] = useState(
    initialSettings.emailAlertsEnabled
  );
  const [alertRecipientEmail, setAlertRecipientEmail] = useState(
    initialSettings.alertRecipientEmail ?? ""
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const metrics = useMemo(() => {
    const pending = tasks.filter((t) => t.status === "pending");
    const overdue = pending.filter((t) => t.dueDate < todayIso).length;
    const dueToday = pending.filter((t) => t.dueDate === todayIso).length;
    const upcoming = pending.filter((t) => t.dueDate > todayIso).length;
    const completed = tasks.filter((t) => t.status === "completed").length;
    return { overdue, dueToday, upcoming, completed, pendingTotal: pending.length };
  }, [tasks, todayIso]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (kindFilter !== "all" && t.kind !== kindFilter) return false;
      return true;
    });
  }, [tasks, statusFilter, kindFilter]);

  async function refreshTasks(forceSync = false) {
    setSyncing(true);
    try {
      const res = await fetch(
        `/api/travel/tasks?status=all${forceSync ? "&sync=1" : ""}`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error("No se pudieron cargar los recordatorios");
      const data = await res.json();
      setTasks(data.tasks ?? []);
      if (data.settings) setSettings(data.settings);
      if (forceSync) {
        const created = data.sync?.created ?? 0;
        const emailed = data.sync?.emailed ?? 0;
        toast(
          `Seguimiento actualizado (${created} nuevo(s)${
            emailed > 0 ? `, ${emailed} notificado(s) por correo` : ""
          })`,
          "success"
        );
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "Error al sincronizar", "error");
    } finally {
      setSyncing(false);
    }
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/travel/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDescription.trim() || null,
          dueDate: newDueDate,
          priority: newPriority,
          kind: "manual",
        }),
      });
      if (!res.ok) throw new Error("No se pudo crear la tarea");
      const data = await res.json();
      setTasks((prev) => [data.task, ...prev]);
      setCreateOpen(false);
      setNewTitle("");
      setNewDescription("");
      setNewDueDate(todayIso);
      setNewPriority("normal");
      toast("Tarea creada con éxito", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Error al crear tarea", "error");
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(id: string, nextStatus: TravelTaskStatus) {
    try {
      const res = await fetch(`/api/travel/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error("No se pudo actualizar la tarea");
      const data = await res.json();
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...data.task } : t))
      );
      toast(
        nextStatus === "completed"
          ? "Tarea marcada como completada"
          : nextStatus === "dismissed"
          ? "Aviso descartado"
          : "Tarea reabierta",
        "info"
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : "Error al actualizar", "error");
    }
  }

  async function handleDeleteTask(id: string) {
    try {
      const res = await fetch(`/api/travel/tasks/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("No se pudo eliminar la tarea");
      setTasks((prev) => prev.filter((t) => t.id !== id));
      toast("Tarea eliminada", "info");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Error al eliminar", "error");
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/travel/tasks/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quoteFollowupDays: Number(quoteFollowupDays) || 3,
          paymentNoticeDays: Number(paymentNoticeDays) || 3,
          emailAlertsEnabled,
          alertRecipientEmail: alertRecipientEmail.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || data.error || "Error al guardar reglas");
      }
      setSettings(data.settings);
      setSettingsOpen(false);
      toast("Reglas de seguimiento y alertas guardadas", "success");
      await refreshTasks(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Error al guardar reglas", "error");
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-background">
      {/* Cabecera */}
      <div className="border-b border-border bg-card px-4 py-4 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-brand" />
                <h1 className="text-lg font-bold tracking-tight text-foreground">
                  Recordatorios y Seguimiento
                </h1>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Tareas automáticas para propuestas sin respuesta ({settings.quoteFollowupDays}d) y vencimientos de depósitos ({settings.paymentNoticeDays}d antes).
                {settings.emailAlertsEnabled ? " · Alertas por correo activas" : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={syncing}
                onClick={() => void refreshTasks(true)}
                className="gap-1.5 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                Verificar ahora
              </Button>
              {canManageSettings && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSettingsOpen((v) => !v)}
                  className="gap-1.5 text-xs"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  Reglas y correo
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => setCreateOpen(true)}
                className="gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Nueva tarea
              </Button>
            </div>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold uppercase text-rose-600">
                Vencidas
              </div>
              <div className="text-xl font-black text-rose-600">{metrics.overdue}</div>
            </div>
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold uppercase text-amber-600">
                Para hoy
              </div>
              <div className="text-xl font-black text-amber-600">{metrics.dueToday}</div>
            </div>
            <div className="rounded-xl border border-border bg-muted/20 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold uppercase text-muted-foreground">
                Próximas
              </div>
              <div className="text-xl font-black text-foreground">{metrics.upcoming}</div>
            </div>
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold uppercase text-emerald-600">
                Completadas
              </div>
              <div className="text-xl font-black text-emerald-600">
                {metrics.completed}
              </div>
            </div>
          </div>

          {/* Panel de reglas y correo SMTP */}
          {settingsOpen && canManageSettings && (
            <form
              onSubmit={handleSaveSettings}
              className="rounded-xl border border-brand/25 bg-brand/5 p-4 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    Reglas automáticas y alertas por correo (SMTP)
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Ajusta los días de seguimiento y activa o desactiva el envío automático de alertas por correo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="rounded p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Días sin respuesta (propuestas)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={60}
                    value={quoteFollowupDays}
                    onChange={(e) => setQuoteFollowupDays(Number(e.target.value) || 1)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Días de aviso (antes de depósito/pago)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={60}
                    value={paymentNoticeDays}
                    onChange={(e) => setPaymentNoticeDays(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Correo destino de alertas (opcional)
                  </label>
                  <Input
                    type="email"
                    placeholder="Usa remitente SMTP por defecto"
                    value={alertRecipientEmail}
                    onChange={(e) => setAlertRecipientEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 text-brand shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-foreground">
                      Enviar alertas automáticas por correo electrónico (SMTP)
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Requiere tener SMTP activo en{" "}
                      <Link href="/settings/email" className="underline font-medium">
                        Ajustes → Correo
                      </Link>
                      .
                    </div>
                  </div>
                </div>
                <Switch
                  checked={emailAlertsEnabled}
                  onCheckedChange={setEmailAlertsEnabled}
                  label="Enviar alertas automáticas por correo electrónico"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSettingsOpen(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" size="sm" disabled={savingSettings}>
                  {savingSettings && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
                  Guardar reglas
                </Button>
              </div>
            </form>
          )}

          {/* Filtros */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["pending", "completed", "dismissed", "all"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    statusFilter === st
                      ? "bg-brand text-white"
                      : "bg-muted/50 text-muted-foreground hover:bg-accent hover:text-foreground"
                  }`}
                >
                  {st === "pending"
                    ? `Pendientes (${metrics.pendingTotal})`
                    : st === "completed"
                    ? "Completadas"
                    : st === "dismissed"
                    ? "Descartadas"
                    : "Todas"}
                </button>
              ))}
            </div>

            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as TravelTaskKind | "all")}
              className="h-8 rounded-md border border-input bg-card px-2.5 text-xs font-medium"
            >
              <option value="all">Todos los tipos</option>
              <option value="quote_followup">Propuestas sin respuesta</option>
              <option value="payment_due">Vencimiento de depósitos / pagos</option>
              <option value="manual">Tareas manuales</option>
            </select>
          </div>
        </div>
      </div>

      {/* Lista de tareas */}
      <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
        {filteredTasks.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-border bg-card/50 py-14 text-center space-y-2">
            <CheckCircle2 className="h-10 w-10 mx-auto text-emerald-500/60" />
            <h3 className="text-sm font-bold text-foreground">
              No hay tareas en esta vista
            </h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              Cuando una propuesta lleve más de {settings.quoteFollowupDays} días sin respuesta o un depósito esté por vencer, aparecerá aquí automáticamente.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredTasks.map((t) => {
              const isOverdue = t.status === "pending" && t.dueDate < todayIso;
              const pBadge = PRIORITY_BADGE[t.priority] ?? PRIORITY_BADGE.normal;
              return (
                <div
                  key={t.id}
                  className={`rounded-xl border bg-card p-4 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isOverdue ? "border-rose-500/35 bg-rose-500/[0.02]" : "border-border"
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${pBadge.className}`}
                      >
                        {pBadge.label}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                        {t.kind === "payment_due" ? (
                          <Wallet className="h-3 w-3" />
                        ) : t.kind === "quote_followup" ? (
                          <FileText className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {TRAVEL_TASK_KIND_LABELS[t.kind] ?? t.kind}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                          isOverdue ? "text-rose-600" : "text-muted-foreground"
                        }`}
                      >
                        {isOverdue ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : (
                          <Calendar className="h-3 w-3" />
                        )}
                        {t.dueDate}
                        {isOverdue ? " (Vencida)" : ""}
                      </span>
                      {t.emailNotifiedAt && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 font-medium">
                          <Mail className="h-3 w-3" /> Notificada
                        </span>
                      )}
                    </div>

                    <div
                      className={`text-sm font-bold text-foreground ${
                        t.status !== "pending" ? "line-through opacity-60" : ""
                      }`}
                    >
                      {t.title}
                    </div>
                    {t.description && (
                      <p className="text-xs text-muted-foreground">{t.description}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
                      {t.contactId && (
                        <>
                          <Link
                            href={`/contacts/${t.contactId}`}
                            className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                          >
                            <User className="h-3 w-3" />
                            Ficha 360°{t.contactName ? ` (${t.contactName})` : ""}
                          </Link>
                          <Link
                            href={`/inbox?contact=${t.contactId}`}
                            className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:underline"
                          >
                            <MessageSquare className="h-3 w-3" />
                            Abrir chat
                          </Link>
                        </>
                      )}
                      {t.quoteId && (
                        <Link
                          href={t.isBooking ? `/trips?id=${t.quoteId}` : `/quotes`}
                          className="inline-flex items-center gap-1 font-semibold text-foreground hover:underline"
                        >
                          <FileText className="h-3 w-3" />
                          {t.isBooking ? "Ver viaje" : "Ver cotización"}
                          {t.quoteNumber ? ` (${t.quoteNumber})` : ""}
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {t.status === "pending" ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleStatusChange(t.id, "completed")}
                          className="h-8 gap-1 text-xs text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Completar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleStatusChange(t.id, "dismissed")}
                          className="h-8 text-xs text-muted-foreground"
                        >
                          Descartar
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleStatusChange(t.id, "pending")}
                        className="h-8 text-xs"
                      >
                        Reabrir
                      </Button>
                    )}
                    {!t.autoKey && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDeleteTask(t.id)}
                        className="h-8 w-8 p-0 text-danger-text hover:bg-danger-tint"
                        title="Eliminar tarea"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal crear tarea manual */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-4 bg-muted/30">
              <h3 className="text-sm font-bold text-foreground">
                Nueva tarea de seguimiento
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateTask} className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Título *</label>
                <Input
                  required
                  placeholder="Ej: Llamar a Ricardo para confirmar tiquetes"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Fecha límite *
                  </label>
                  <Input
                    type="date"
                    required
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Prioridad
                  </label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as TravelTaskPriority)}
                    className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs font-medium"
                  >
                    <option value="low">Baja</option>
                    <option value="normal">Normal</option>
                    <option value="high">Alta</option>
                    <option value="urgent">Urgente</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">
                  Descripción / notas
                </label>
                <Textarea
                  rows={3}
                  placeholder="Detalles del seguimiento..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCreateOpen(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" size="sm" disabled={creating}>
                  {creating && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
                  Crear tarea
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
