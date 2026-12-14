"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  Loader2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  buildPackagesCsvTemplate,
  parsePackagesCsv,
  parsePackagesJson,
  type ParsedPackageImportRow,
} from "@/lib/travel/package-import";

interface ImportPackagesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImported: (count: number) => void;
}

export function ImportPackagesModal({
  isOpen,
  onClose,
  onImported,
}: ImportPackagesModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ParsedPackageImportRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  if (!isOpen) return null;

  const validRows = rows.filter((r) => r.isValid && r.payload);
  const invalidCount = rows.length - validRows.length;

  const reset = () => {
    setRows([]);
    setFileName("");
    setErrorMessage(null);
    setImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = () => {
    if (importing) return;
    reset();
    onClose();
  };

  const handleDownloadCsvTemplate = () => {
    const csv = buildPackagesCsvTemplate();
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "plantilla-paquetes-viajentor.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      try {
        const lower = file.name.toLowerCase();
        const isJson = lower.endsWith(".json") || text.trim().startsWith("{") || text.trim().startsWith("[");
        const parsed = isJson ? parsePackagesJson(text) : parsePackagesCsv(text);
        if (parsed.length === 0) {
          setRows([]);
          setErrorMessage(
            "No se encontraron paquetes en el archivo. Verifica el formato o descarga la plantilla CSV."
          );
          return;
        }
        setRows(parsed);
      } catch (err) {
        setRows([]);
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "No se pudo leer el archivo seleccionado."
        );
      }
    };
    reader.onerror = () => {
      setErrorMessage("Error al leer el archivo local.");
    };
    reader.readAsText(file, "utf-8");
  };

  const handleImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/travel/packages/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packages: validRows.map((r) => r.payload),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        count?: number;
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        throw new Error(
          data?.error?.message ?? "No se pudieron importar los paquetes."
        );
      }
      const importedCount = data?.count ?? validRows.length;
      reset();
      onImported(importedCount);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error al importar paquetes."
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-packages-title"
    >
      <div className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-border-strong bg-popover text-popover-foreground shadow-pop">
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2
              id="import-packages-title"
              className="text-base font-bold text-foreground"
            >
              Importar paquetes turísticos
            </h2>
            <p className="mt-0.5 text-xs text-text-3">
              Carga un archivo CSV o un catálogo exportado en JSON para acelerar la implementación de la agencia.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            aria-label="Cerrar"
            className="rounded-md p-1.5 text-text-3 hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Aviso de borrador por defecto */}
          <div className="flex items-start gap-2.5 rounded-lg border border-brand-soft bg-brand-tint px-3.5 py-2.5 text-xs text-brand-text">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Todos los paquetes importados se guardarán en estado{" "}
              <strong>Borrador</strong> por defecto. Así podrás revisar tarifas,
              fechas de salida y vencimientos antes de activarlos para el agente IA
              y el cotizador.
            </p>
          </div>

          {/* Zona de carga + plantilla */}
          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border-strong bg-subtle p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-brand">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {fileName || "Selecciona un archivo .csv o .json"}
                </p>
                <p className="text-xs text-text-3">
                  CSV para carga rápida desde Excel/Sheets, o JSON para clonar paquetes con múltiples salidas, hoteles e itinerarios completos.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadCsvTemplate}
              >
                <Download className="h-3.5 w-3.5" />
                Plantilla CSV
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                Elegir archivo
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.json,text/csv,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-danger-soft bg-danger-tint px-3.5 py-2.5 text-xs font-medium text-danger-text"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Previsualización */}
          {rows.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="font-semibold text-foreground">
                    {rows.length} detectado(s)
                  </span>
                  <span className="text-success-text font-medium">
                    {validRows.length} listo(s) para borrador
                  </span>
                  {invalidCount > 0 && (
                    <span className="text-danger-text font-medium">
                      {invalidCount} con error (se omitirán)
                    </span>
                  )}
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={reset}>
                  Limpiar lista
                </Button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-subtle text-text-2">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">Paquete</th>
                      <th className="px-3 py-2.5 font-semibold">Ruta</th>
                      <th className="px-3 py-2.5 font-semibold">Salidas</th>
                      <th className="px-3 py-2.5 font-semibold">Vencimiento</th>
                      <th className="px-3 py-2.5 font-semibold">Estado</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Quitar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((row) => (
                      <tr key={row.rowId} className="hover:bg-row-hover">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5 font-semibold text-foreground">
                            {row.source === "json" ? (
                              <FileJson className="h-3.5 w-3.5 shrink-0 text-brand-ink" />
                            ) : (
                              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-success-text" />
                            )}
                            <span className="truncate max-w-[220px]">{row.title}</span>
                          </div>
                          <span className="text-[11px] text-text-3">{row.currency}</span>
                        </td>
                        <td className="px-3 py-2.5 text-text-2">
                          {row.originCity
                            ? `${row.originCity} → ${row.destination}`
                            : row.destination}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-text-2">
                          <div>
                            {row.startDate} al {row.endDate}
                          </div>
                          {row.departuresCount > 1 && (
                            <span className="text-[11px] font-medium text-brand-ink">
                              {row.departuresCount} salidas programadas
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-text-2">
                          {row.bookingDeadline}
                        </td>
                        <td className="px-3 py-2.5">
                          {row.isValid ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-warning-soft bg-warning-tint px-2 py-0.5 text-[11px] font-semibold text-warning-text">
                              Borrador
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-danger-text">
                              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                              {row.error}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setRows((prev) => prev.filter((r) => r.rowId !== row.rowId))
                            }
                            aria-label={`Quitar ${row.title}`}
                            className="rounded p-1 text-text-3 hover:bg-danger-tint hover:text-danger-text"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Pie */}
        <div className="flex items-center justify-end gap-2 border-t border-border bg-subtle px-5 py-3">
          <Button
            type="button"
            variant="ghost"
            onClick={handleClose}
            disabled={importing}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={() => void handleImport()}
            disabled={importing || validRows.length === 0}
          >
            {importing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Importando…
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Importar {validRows.length > 0 ? `${validRows.length} en borrador` : "en borrador"}
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
