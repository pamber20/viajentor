"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Package,
  Play,
  Sparkles,
  TrendingDown,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { useEvents } from "@/components/use-events";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Textarea } from "@/components/ui/textarea";

type Run = {
  id: string;
  status: "running" | "done" | "failed";
  score: number | null;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
  delta: number | null;
};

type PersonaSummary = {
  key: string;
  label: string;
  description: string;
};

type Hallazgo = {
  tipo: "alucinacion" | "fuera_de_kb" | "debio_escalar" | "tono";
  evidencia: string;
  sugerencia?: { pregunta: string; respuesta: string };
};

type Case = {
  id: string;
  persona: string;
  personaLabel: string;
  status: string;
  veredicto: "verde" | "amarillo" | "rojo" | null;
  hallazgos: Hallazgo[];
  transcript: { role: "cliente" | "agente"; text: string }[];
};

const TIPO_LABELS: Record<Hallazgo["tipo"], string> = {
  alucinacion: "Alucinación",
  fuera_de_kb: "Fuera del conocimiento",
  debio_escalar: "Debió escalar",
  tono: "Tono",
};

export function LabClient() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [personas, setPersonas] = useState<PersonaSummary[]>([]);
  const [activePackagesCount, setActivePackagesCount] = useState<number | null>(null);
  const [aiConfigured, setAiConfigured] = useState(true);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ run: Run; cases: Case[] } | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refetchRuns = useCallback(async () => {
    const res = await fetch("/api/lab/runs").catch(() => null);
    if (!res?.ok) return;
    const data = (await res.json()) as {
      runs: Run[];
      aiConfigured: boolean;
      activePackagesCount?: number;
      personas?: PersonaSummary[];
    };
    setRuns(data.runs);
    setAiConfigured(data.aiConfigured);
    if (typeof data.activePackagesCount === "number") {
      setActivePackagesCount(data.activePackagesCount);
    }
    if (Array.isArray(data.personas)) {
      setPersonas(data.personas);
    }
    if (!selectedRunId && data.runs[0]) setSelectedRunId(data.runs[0].id);
  }, [selectedRunId]);

  const refetchDetail = useCallback(async (runId: string) => {
    const res = await fetch(`/api/lab/runs/${runId}`).catch(() => null);
    if (!res?.ok) return;
    setDetail((await res.json()) as { run: Run; cases: Case[] });
  }, []);

  useEffect(() => {
    void refetchRuns();
  }, [refetchRuns]);

  useEffect(() => {
    if (selectedRunId) void refetchDetail(selectedRunId);
  }, [selectedRunId, refetchDetail]);

  useEvents({
    onLabRun: (data) => {
      setProgress(data.status === "running" ? data.progress : null);
      void refetchRuns();
      if (selectedRunId === data.runId || !selectedRunId) {
        setSelectedRunId(data.runId);
        void refetchDetail(data.runId);
      }
    },
  });

  async function launch() {
    setLaunching(true);
    setError(null);
    const res = await fetch("/api/lab/runs", { method: "POST" }).catch(() => null);
    setLaunching(false);
    if (!res) return;
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      setError(data?.error?.message ?? "No se pudo iniciar la evaluación");
      return;
    }
    const data = (await res.json()) as { runId: string };
    setSelectedRunId(data.runId);
    setProgress({ done: 0, total: personas.length || 6 });
    void refetchRuns();
  }

  const running = runs.some((r) => r.status === "running");
  const lastDoneRun = runs.find((r) => r.status === "done" && r.score !== null);

  if (!aiConfigured) {
    return (
      <div className="flex h-full flex-col bg-background">
        <PageHeader
          title="Laboratorio de pruebas"
          subtitle="Evalúa tu agente con 6 viajeros simulados y tu catálogo vigente, sin enviar mensajes reales ni crear cotizaciones."
          actions={
            <Button disabled>
              <Play className="h-4 w-4" />
              Correr evaluación
            </Button>
          }
        />
        <div className="m-6 rounded-xl border border-brand-soft bg-brand-tint p-8 text-center">
          <Sparkles className="mx-auto mb-2 h-8 w-8 text-brand" />
          <p className="font-semibold text-foreground">
            Configura tu proveedor de IA para usar el Laboratorio
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-2">
            El Laboratorio necesita un proveedor de IA activo: configúralo en{" "}
            <Link
              href="/settings/ai"
              className="font-semibold text-brand-ink underline underline-offset-2"
            >
              Ajustes → IA
            </Link>{" "}
            y vuelve aquí.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-background">
      <PageHeader
        title="Laboratorio de pruebas"
        subtitle="Simula 6 viajeros reales contra tu agente y catálogo de paquetes activos, sin enviar mensajes por WhatsApp ni crear cotizaciones reales."
        metrics={[
          { label: "Corridas", value: runs.length },
          {
            label: "Último score",
            value: lastDoneRun?.score != null ? `${lastDoneRun.score}/100` : "—",
            tone:
              lastDoneRun?.score != null
                ? lastDoneRun.score >= 80
                  ? "success"
                  : lastDoneRun.score >= 50
                    ? "warning"
                    : "danger"
                : "default",
          },
          {
            label: "Paquetes activos evaluados",
            value: activePackagesCount ?? "—",
            tone: activePackagesCount === 0 ? "warning" : "brand",
          },
        ]}
        actions={
          <Button onClick={() => void launch()} disabled={running || launching}>
            <Play className="h-4 w-4" />
            {running ? "Evaluación en curso…" : "Correr evaluación"}
          </Button>
        }
      />

      {activePackagesCount === 0 && (
        <div className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning-soft bg-warning-tint px-4 py-3 text-xs text-warning-text sm:mx-6">
          <span className="flex items-center gap-2 font-medium">
            <Package className="h-4 w-4 shrink-0" />
            Aún no tienes paquetes turísticos activos. El agente se evaluará solo con la base de conocimiento (KB).
          </span>
          <Link
            href="/packages"
            className="font-semibold underline underline-offset-2 hover:opacity-80"
          >
            Ir a Paquetes Turísticos
          </Link>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mx-4 mt-3 rounded-lg border border-danger-soft bg-danger-tint px-3.5 py-2 text-xs font-medium text-danger-text sm:mx-6"
        >
          {error}
        </p>
      )}

      {running && progress && (
        <div className="mx-4 mt-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:mx-6">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-semibold text-foreground">
              Evaluando viajeros simulados…
            </span>
            <span className="tabular-nums text-text-3">
              {progress.done} / {progress.total}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-brand transition-all"
              style={{
                width: `${progress.total > 0 ? (progress.done / progress.total) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
      )}

      <div className="grid gap-4 p-4 sm:gap-6 sm:p-6 lg:grid-cols-[280px_1fr]">
        <HistoryList
          runs={runs}
          selectedRunId={selectedRunId}
          onSelect={setSelectedRunId}
        />

        {detail ? (
          <Report detail={detail} onApplied={() => void refetchDetail(detail.run.id)} />
        ) : (
          <div className="space-y-4">
            <EmptyState
              icon={FlaskConical}
              className="rounded-xl border border-dashed border-border-strong bg-card p-10"
              title={runs.length === 0 ? "Sin evaluaciones todavía" : "Selecciona una corrida"}
              description={
                runs.length === 0
                  ? "Ejecuta tu primera prueba: 6 viajeros simulados conversarán con tu agente sobre paquetes, tarifas, abonos y reclamos, y un juez evaluará alucinaciones y escalado."
                  : "Abre una evaluación del historial para revisar el score, los hallazgos y las transcripciones."
              }
              action={
                runs.length === 0 ? (
                  <Button onClick={() => void launch()} disabled={running || launching}>
                    <Play className="h-4 w-4" />
                    Correr primera evaluación
                  </Button>
                ) : undefined
              }
            />

            {personas.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">
                    Escenarios de Viajentor 2.0 ({personas.length} viajeros simulados)
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2.5 sm:grid-cols-2">
                  {personas.map((p) => (
                    <div
                      key={p.key}
                      className="rounded-lg border border-border bg-subtle p-3"
                    >
                      <p className="text-xs font-bold text-foreground">{p.label}</p>
                      <p className="mt-0.5 text-xs text-text-3">{p.description}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function HistoryList({
  runs,
  selectedRunId,
  onSelect,
}: {
  runs: Run[];
  selectedRunId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-text-3">Historial de evaluaciones</p>
      {runs.length === 0 && (
        <p className="text-xs text-text-3">Sin corridas todavía.</p>
      )}
      {runs.map((run) => (
        <button
          key={run.id}
          onClick={() => onSelect(run.id)}
          className={`w-full rounded-xl border p-3 text-left transition-colors hover:bg-accent ${
            selectedRunId === run.id
              ? "border-brand bg-brand-tint"
              : "border-border bg-card"
          }`}
        >
          <div className="flex items-center justify-between">
            <ScoreBadge run={run} />
            {run.delta !== null && run.delta !== 0 && (
              <span
                className={`flex items-center gap-0.5 text-xs font-semibold tabular-nums ${
                  run.delta > 0 ? "text-success-text" : "text-danger-text"
                }`}
              >
                {run.delta > 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" />
                )}
                {run.delta > 0 ? "+" : ""}
                {run.delta}
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] tabular-nums text-text-3">
            {new Date(run.startedAt).toLocaleString("es-CO", {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </button>
      ))}
    </div>
  );
}

function ScoreBadge({ run }: { run: Run }) {
  if (run.status === "running") return <Badge variant="secondary">En curso…</Badge>;
  if (run.status === "failed") return <Badge variant="destructive">Fallida</Badge>;
  const score = run.score ?? 0;
  const variant = score >= 80 ? "success" : score >= 50 ? "warning" : "destructive";
  return (
    <Badge variant={variant} className="tabular-nums">
      Score {score}
    </Badge>
  );
}

function Report({
  detail,
  onApplied,
}: {
  detail: { run: Run; cases: Case[] };
  onApplied: () => void;
}) {
  const { run, cases } = detail;
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Resultado de la evaluación</CardTitle>
            <ScoreBadge run={run} />
          </div>
          {run.status === "failed" && (
            <p className="text-sm text-danger-text">
              La evaluación falló: {run.error ?? "error desconocido"}. Vuelve a
              intentarlo.
            </p>
          )}
        </CardHeader>
        {run.status === "done" && (
          <CardContent>
            <div className="grid grid-cols-3 gap-3 text-center text-sm">
              {(
                [
                  { key: "verde", label: "Aprobados", tone: "text-success-text" },
                  { key: "amarillo", label: "Mejorables", tone: "text-warning-text" },
                  { key: "rojo", label: "Con fallas", tone: "text-danger-text" },
                ] as const
              ).map((v) => (
                <div key={v.key} className="rounded-lg border border-border bg-subtle p-3">
                  <p className={`text-2xl font-bold tabular-nums ${v.tone}`}>
                    {cases.filter((c) => c.veredicto === v.key).length}
                  </p>
                  <p className="text-xs text-text-3">{v.label}</p>
                </div>
              ))}
            </div>
            {cases.some((c) => c.status === "judge_failed") && (
              <p className="mt-3 text-xs text-warning-text">
                {cases.filter((c) => c.status === "judge_failed").length} caso(s) sin
                veredicto (el juez no respondió válido); excluidos del score.
              </p>
            )}
          </CardContent>
        )}
      </Card>

      {cases.map((c) => (
        <CaseCard key={c.id} testCase={c} onApplied={onApplied} />
      ))}
    </div>
  );
}

function CaseCard({ testCase, onApplied }: { testCase: Case; onApplied: () => void }) {
  const [open, setOpen] = useState(false);
  const c = testCase;
  const icon =
    c.veredicto === "verde" ? (
      <CheckCircle2 className="h-4 w-4 text-success-text" />
    ) : c.veredicto === "amarillo" ? (
      <AlertTriangle className="h-4 w-4 text-warning-text" />
    ) : c.veredicto === "rojo" ? (
      <XCircle className="h-4 w-4 text-danger-text" />
    ) : (
      <AlertTriangle className="h-4 w-4 text-text-3" />
    );

  return (
    <Card className="transition-all duration-150 hover:border-brand hover:shadow-md">
      <CardHeader className="pb-3">
        <button
          type="button"
          className="flex w-full items-center justify-between text-left"
          onClick={() => setOpen(!open)}
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
            {icon}
            {c.personaLabel}
            {c.status === "judge_failed" && (
              <Badge variant="secondary">Sin veredicto</Badge>
            )}
          </span>
          <span className="flex items-center gap-2 text-xs text-text-3">
            {c.hallazgos.length > 0 && `${c.hallazgos.length} hallazgo(s)`}
            {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>
      </CardHeader>
      {open && (
        <CardContent className="space-y-3">
          {c.hallazgos.map((h, i) => (
            <HallazgoCard key={i} hallazgo={h} caseId={c.id} index={i} onApplied={onApplied} />
          ))}
          <div className="rounded-lg border border-border bg-subtle p-3">
            <p className="mb-2 text-xs font-semibold text-text-3">
              Conversación simulada
            </p>
            <div className="space-y-1.5 text-sm">
              {c.transcript.map((t, i) => (
                <p key={i}>
                  <span
                    className={
                      t.role === "cliente"
                        ? "font-semibold text-info-text"
                        : "font-semibold text-brand-ink"
                    }
                  >
                    {t.role === "cliente" ? "Viajero" : "Agente"}:
                  </span>{" "}
                  {t.text}
                </p>
              ))}
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

function HallazgoCard({
  hallazgo,
  caseId,
  index,
  onApplied,
}: {
  hallazgo: Hallazgo;
  caseId: string;
  index: number;
  onApplied: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [pregunta, setPregunta] = useState(hallazgo.sugerencia?.pregunta ?? "");
  const [respuesta, setRespuesta] = useState(hallazgo.sugerencia?.respuesta ?? "");
  const [applied, setApplied] = useState(false);
  const [saving, setSaving] = useState(false);

  async function apply() {
    setSaving(true);
    const res = await fetch("/api/lab/suggestions/apply", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caseId, hallazgoIndex: index, pregunta, respuesta }),
    }).catch(() => null);
    setSaving(false);
    if (res?.ok) {
      setApplied(true);
      setEditing(false);
      onApplied();
    }
  }

  return (
    <div className="rounded-lg border border-warning-soft bg-warning-tint p-3">
      <div className="flex items-center justify-between gap-2">
        <Badge variant="warning">{TIPO_LABELS[hallazgo.tipo]}</Badge>
        {hallazgo.sugerencia && !applied && !editing && (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            Agregar al conocimiento
          </Button>
        )}
        {applied && (
          <span className="text-xs font-semibold text-success-text">
            Agregado al conocimiento ✓
          </span>
        )}
      </div>
      <p className="mt-2 text-sm text-text-2">
        <span className="font-semibold text-foreground">Evidencia:</span>{" "}
        {hallazgo.evidencia}
      </p>
      {editing && hallazgo.sugerencia && (
        <div className="mt-3 space-y-2 rounded-lg border border-border bg-card p-3">
          <div className="space-y-1">
            <Label htmlFor={`sug-q-${caseId}-${index}`}>Pregunta</Label>
            <Input
              id={`sug-q-${caseId}-${index}`}
              value={pregunta}
              onChange={(e) => setPregunta(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`sug-a-${caseId}-${index}`}>Respuesta</Label>
            <Textarea
              id={`sug-a-${caseId}-${index}`}
              rows={3}
              value={respuesta}
              onChange={(e) => setRespuesta(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => void apply()}
              disabled={saving || !pregunta.trim() || !respuesta.trim()}
            >
              {saving ? "Guardando…" : "Guardar en conocimiento"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
