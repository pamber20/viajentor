"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Package,
  Plus,
  Search,
  MapPin,
  Calendar,
  Users,
  Copy,
  Edit,
  Trash2,
  Plane,
  Hotel,
  Car,
  Compass,
  ShieldCheck,
  Sparkles,
  Loader2,
  Upload,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  calculatePackageDisplayDays,
  extractPackageServices,
  formatCurrency,
} from "@/lib/travel/pricing";
import {
  getActiveFutureDepartures,
  getLowestDepartureAdultPrice,
  isPackageExpired,
  resolvePackageDepartures,
} from "@/lib/travel/departures";
import { PackageBuilder } from "@/components/travel/packages/package-builder";
import { ImportPackagesModal } from "@/components/travel/packages/import-packages-modal";
import { buildPackagesExportJson } from "@/lib/travel/package-import";
import type { TravelPackageDeparture } from "@/lib/travel/types";
import type { TravelPackageDto } from "@/server/travel/packages";

export function PackagesClient() {
  const router = useRouter();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [packages, setPackages] = useState<TravelPackageDto[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "draft" | "archived">("all");

  // Estados del editor / builder
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<TravelPackageDto | null>(null);

  // Diálogo de confirmación para eliminar
  const [deletePackageId, setDeletePackageId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Duplicando / Importando
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [quoteDepartureModalPkg, setQuoteDepartureModalPkg] = useState<TravelPackageDto | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const handleExportJson = () => {
    if (packages.length === 0) return;
    const json = buildPackagesExportJson(packages);
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `paquetes-viajentor-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast(`${packages.length} paquete(s) exportado(s) en JSON`, "success");
  };

  const fetchPackages = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/travel/packages", { cache: "no-store" });
      if (!res.ok) throw new Error("Error al obtener paquetes turísticos");
      const data = await res.json();
      const list = (data.packages ?? data.items ?? []) as TravelPackageDto[];
      setPackages(list);
    } catch (err) {
      console.error(err);
      toast("No se pudieron cargar los paquetes turísticos", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchPackages();
  }, [fetchPackages]);

  // Métricas
  const metrics = useMemo(() => {
    const total = packages.length;
    const active = packages.filter((p) => p.status === "active").length;
    const drafts = packages.filter((p) => p.status === "draft").length;
    return { total, active, drafts };
  }, [packages]);

  // Filtrado
  const filteredPackages = useMemo(() => {
    return packages.filter((pkg) => {
      if (statusFilter !== "all" && pkg.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        pkg.title.toLowerCase().includes(q) ||
        pkg.destination.toLowerCase().includes(q) ||
        (Boolean(pkg.originCity) && pkg.originCity!.toLowerCase().includes(q)) ||
        pkg.description?.toLowerCase().includes(q)
      );
    });
  }, [packages, statusFilter, search]);

  const handleDuplicate = async (pkg: TravelPackageDto) => {
    try {
      setDuplicatingId(pkg.id);
      const res = await fetch(`/api/travel/packages/${pkg.id}/duplicate`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Error al duplicar paquete");
      const data = await res.json();
      const duplicated = (data.package ?? data) as TravelPackageDto;
      setPackages((prev) => [duplicated, ...prev]);
      toast(`Paquete "${pkg.title}" duplicado exitosamente`, "success");
    } catch (err) {
      console.error(err);
      toast("No se pudo duplicar el paquete", "error");
    } finally {
      setDuplicatingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deletePackageId) return;
    try {
      setDeleting(true);
      const res = await fetch(`/api/travel/packages/${deletePackageId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Error al eliminar paquete");
      setPackages((prev) => prev.filter((p) => p.id !== deletePackageId));
      toast("Paquete turístico eliminado", "success");
      setDeletePackageId(null);
    } catch (err) {
      console.error(err);
      toast("No se pudo eliminar el paquete", "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleQuoteWithPackage = (pkg: TravelPackageDto, departureId?: string) => {
    if (pkg.status !== "active") {
      toast(
        pkg.status === "draft"
          ? "Este paquete está en Borrador. Actívalo primero para poder cotizarlo."
          : "Este paquete está Archivado y no se puede cotizar.",
        "error"
      );
      return;
    }
    if (departureId) {
      router.push(`/quotes?packageId=${pkg.id}&departureId=${encodeURIComponent(departureId)}`);
      return;
    }
    const allDeps = resolvePackageDepartures(pkg);
    const activeFuture = getActiveFutureDepartures(allDeps, undefined, pkg.expiresAt);
    if (activeFuture.length > 1) {
      setQuoteDepartureModalPkg(pkg);
      return;
    }
    const targetDep = activeFuture[0] ?? allDeps[0];
    if (targetDep?.id) {
      router.push(`/quotes?packageId=${pkg.id}&departureId=${encodeURIComponent(targetDep.id)}`);
    } else {
      router.push(`/quotes?packageId=${pkg.id}`);
    }
  };

  // Si el builder está abierto, lo mostramos a pantalla completa
  if (isBuilderOpen) {
    return (
      <PackageBuilder
        initialPackage={editingPackage}
        onClose={() => {
          setIsBuilderOpen(false);
          setEditingPackage(null);
        }}
        onSaved={(savedPkg) => {
          setIsBuilderOpen(false);
          setEditingPackage(null);
          if (savedPkg) {
            setPackages((prev) => {
              const idx = prev.findIndex((p) => p.id === savedPkg.id);
              if (idx >= 0) {
                const next = [...prev];
                next[idx] = savedPkg;
                return next;
              }
              return [savedPkg, ...prev];
            });
          }
          fetchPackages();
        }}
        onQuoteWithPackage={(pkg) => {
          setIsBuilderOpen(false);
          setEditingPackage(null);
          handleQuoteWithPackage(pkg);
        }}
      />
    );
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-background">
      <PageHeader
        title="Paquetes turísticos"
        subtitle="Catálogo maestro con múltiples salidas, itinerarios y tarifas listas para cotizar."
        metrics={[
          { label: "Total", value: metrics.total },
          { label: "Activos", value: metrics.active, tone: "success" },
          { label: "Borradores", value: metrics.drafts, tone: "warning" },
        ]}
        actions={
          <>
            {packages.length > 0 && (
              <Button variant="outline" onClick={handleExportJson} className="gap-1.5">
                <Download className="h-4 w-4" />
                Exportar JSON
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => setIsImportOpen(true)}
              className="gap-1.5"
            >
              <Upload className="h-4 w-4" />
              Importar
            </Button>
            <Button
              onClick={() => {
                setEditingPackage(null);
                setIsBuilderOpen(true);
              }}
              className="gap-1.5"
            >
              <Plus className="h-4 w-4" />
              Crear paquete
            </Button>
          </>
        }
      />

      <div className="p-4 sm:p-6 space-y-5 w-full pb-12">
      {/* Filters and search */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-card p-3 rounded-xl border border-border shadow-sm">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Buscar por título, destino, código..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          <Button
            variant={statusFilter === "all" ? "default" : "ghost"}
            size="sm"
            onClick={() => setStatusFilter("all")}
            className="text-xs h-8"
          >
            Todos ({packages.length})
          </Button>
          <Button
            variant={statusFilter === "active" ? "default" : "ghost"}
            size="sm"
            onClick={() => setStatusFilter("active")}
            className="text-xs h-8 text-success-text font-medium"
          >
            Activos ({packages.filter((p) => p.status === "active").length})
          </Button>
          <Button
            variant={statusFilter === "draft" ? "default" : "ghost"}
            size="sm"
            onClick={() => setStatusFilter("draft")}
            className="text-xs h-8 text-warning-text font-medium"
          >
            Borradores ({packages.filter((p) => p.status === "draft").length})
          </Button>
          <Button
            variant={statusFilter === "archived" ? "default" : "ghost"}
            size="sm"
            onClick={() => setStatusFilter("archived")}
            className="text-xs h-8 text-text-2 font-medium"
          >
            Archivados ({packages.filter((p) => p.status === "archived").length})
          </Button>
        </div>
      </div>

      {/* Packages Grid */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-muted-foreground">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm">Cargando paquetes turísticos...</p>
        </div>
      ) : filteredPackages.length === 0 ? (
        <div className="py-20 text-center border-2 border-dashed border-border rounded-2xl bg-card p-6">
          <Package className="h-16 w-16 mx-auto text-muted-foreground/30 mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No se encontraron paquetes
          </h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto mt-1 mb-6">
            {search
              ? "No hay paquetes turísticos que coincidan con los filtros aplicados."
              : "Crea tu primer paquete turístico para predefinir itinerarios y cotizar en segundos."}
          </p>
          <Button
            onClick={() => {
              setEditingPackage(null);
              setIsBuilderOpen(true);
            }}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            Crear Paquete Turístico
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPackages.map((pkg) => {
            const totalAdults = pkg.passengers || 1;
            const totalChildren = pkg.childPassengers || 0;
            const totalPax = totalAdults + totalChildren;

            // Servicios incluidos mediante detección multifuente
            const services = extractPackageServices(pkg);
            const displayDays = calculatePackageDisplayDays(pkg);
            const allDeps = resolvePackageDepartures(pkg);
            const activeFutureDeps = getActiveFutureDepartures(allDeps, undefined, pkg.expiresAt);
            const packageExpired = isPackageExpired(pkg.expiresAt);
            const hasValidDepartures = !packageExpired && activeFutureDeps.length > 0;
            const lowestPrice = getLowestDepartureAdultPrice(allDeps);
            const displayPrice = lowestPrice ?? pkg.totals.finalTotal;
            const hasMultipleDepartures = activeFutureDeps.length > 1 || allDeps.length > 1;
            const firstDeadline = allDeps[0]?.bookingDeadline || pkg.expiresAt;

            return (
              <div
                key={pkg.id}
                className="bg-card border border-border rounded-xl shadow-sm hover:shadow-md hover:border-brand transition-all flex flex-col justify-between overflow-hidden group"
              >
                <div className="p-5">
                  {/* Status & Code */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`text-[11px] font-semibold uppercase px-2.5 py-0.5 rounded-full ${
                        pkg.status === "active"
                          ? "bg-success-tint text-success-text border border-success-soft"
                          : pkg.status === "draft"
                          ? "bg-warning-tint text-warning-text border border-warning-soft"
                          : "bg-muted text-text-2 border border-border"
                      }`}
                    >
                      {pkg.status === "active"
                        ? "Activo"
                        : pkg.status === "draft"
                        ? "Borrador"
                        : "Archivado"}
                    </span>
                    {(packageExpired || activeFutureDeps.length === 0) && (
                      <span className="text-[11px] font-semibold uppercase px-2.5 py-0.5 rounded-full bg-danger-tint text-danger-text border border-danger-soft">
                        Vencido
                      </span>
                    )}
                    {!packageExpired && activeFutureDeps.length > 0 && firstDeadline && (
                      <span className="text-[11px] text-muted-foreground font-medium">
                        Vence: {firstDeadline}
                      </span>
                    )}
                  </div>

                  {/* Title & Destination */}
                  <h3 className="text-lg font-bold text-foreground transition-colors group-hover:text-brand-ink line-clamp-1">
                    {pkg.title}
                  </h3>

                  <div className="flex items-center gap-1.5 text-xs font-semibold text-primary mt-1 mb-3">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {pkg.originCity ? `${pkg.originCity} ➔ ${pkg.destination}` : pkg.destination}
                    </span>
                  </div>

                  {pkg.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
                      {pkg.description}
                    </p>
                  )}

                  {/* Fechas fijas y pasajeros */}
                  <div className="space-y-1.5 text-xs text-muted-foreground bg-subtle p-2.5 rounded-lg mb-3">
                    {hasMultipleDepartures ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1.5 text-foreground font-semibold">
                            <Calendar className="h-3.5 w-3.5 text-primary shrink-0" />
                            {activeFutureDeps.length > 0
                              ? `${activeFutureDeps.length} salidas disponibles`
                              : `${allDeps.length} salidas configuradas`}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            ({displayDays} días / {pkg.nights} noches)
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {(activeFutureDeps.length > 0 ? activeFutureDeps : allDeps)
                            .slice(0, 3)
                            .map((dep) => (
                              <span
                                key={dep.id}
                                className="inline-flex items-center rounded bg-background border border-border px-1.5 py-0.5 text-[10px] font-medium text-foreground"
                              >
                                {dep.startDate}
                                {dep.spots !== null && dep.spots !== undefined
                                  ? ` · ${dep.spots} cupos`
                                  : ""}
                              </span>
                            ))}
                          {(activeFutureDeps.length > 0 ? activeFutureDeps : allDeps).length > 3 && (
                            <span className="text-[10px] text-muted-foreground px-1">
                              +{(activeFutureDeps.length > 0 ? activeFutureDeps : allDeps).length - 3} más
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-foreground shrink-0" />
                        <span className="text-foreground font-medium">
                          {pkg.startDate} al {pkg.endDate}
                        </span>
                        <span className="text-muted-foreground">
                          ({displayDays} días / {pkg.nights} noches)
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span>
                        Base: {pkg.passengers} adultos
                        {pkg.childPassengers > 0 && ` + ${pkg.childPassengers} niños`}
                      </span>
                    </div>
                  </div>

                  {/* Badges de servicios incluidos */}
                  <div className="flex flex-wrap gap-1.5">
                    {services.hasFlight && (
                      <span className="inline-flex items-center gap-1 text-[11px] bg-info-tint text-info-text px-2 py-0.5 rounded font-medium">
                        <Plane className="h-3 w-3" /> Vuelos
                      </span>
                    )}
                    {services.hasHotel && (
                      <span className="inline-flex items-center gap-1 text-[11px] bg-purple-500/10 text-purple-700 px-2 py-0.5 rounded font-medium">
                        <Hotel className="h-3 w-3" /> Hotel
                      </span>
                    )}
                    {services.hasTransfers && (
                      <span className="inline-flex items-center gap-1 text-[11px] bg-warning-tint text-warning-text px-2 py-0.5 rounded font-medium">
                        <Car className="h-3 w-3" /> Traslados
                      </span>
                    )}
                    {services.hasActivities && (
                      <span className="inline-flex items-center gap-1 text-[11px] bg-success-tint text-success-text px-2 py-0.5 rounded font-medium">
                        <Compass className="h-3 w-3" /> Tours
                      </span>
                    )}
                    {services.hasAssistance && (
                      <span className="inline-flex items-center gap-1 text-[11px] bg-danger-tint text-danger-text px-2 py-0.5 rounded font-medium">
                        <ShieldCheck className="h-3 w-3" /> Asistencia Seguro
                      </span>
                    )}
                  </div>
                </div>

                {/* Precios y Botones */}
                <div className="p-4 bg-subtle border-t border-border flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10px] text-muted-foreground uppercase font-semibold">
                        {hasMultipleDepartures ? "Desde" : "Precio Paquete"}
                      </div>
                      <div className="text-lg font-black text-foreground">
                        {formatCurrency(displayPrice, pkg.currency)}
                      </div>
                    </div>
                    {totalPax > 1 && (
                      <div className="text-right">
                        <div className="text-[10px] text-muted-foreground uppercase font-semibold">
                          Por Persona
                        </div>
                        <div className="text-xs font-bold text-muted-foreground">
                          {formatCurrency(displayPrice / totalPax, pkg.currency)}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Acciones principales */}
                  <div className="flex items-center gap-2 pt-1 border-t border-border">
                    {(() => {
                      const canQuote = pkg.status === "active" && hasValidDepartures;
                      const quoteBtnLabel =
                        pkg.status === "draft"
                          ? "En Borrador"
                          : pkg.status === "archived"
                            ? "Archivado"
                            : !hasValidDepartures
                              ? "Paquete Vencido"
                              : "Cotizar con este Paquete";
                      return (
                        <Button
                          size="sm"
                          disabled={!canQuote}
                          onClick={() => handleQuoteWithPackage(pkg)}
                          title={
                            pkg.status === "draft"
                              ? "Activa este paquete para poder cotizarlo"
                              : pkg.status === "archived"
                                ? "Los paquetes archivados no se pueden cotizar"
                                : undefined
                          }
                          className="flex-1 gap-1.5 text-xs font-semibold shadow-sm"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                          {quoteBtnLabel}
                        </Button>
                      );
                    })()}

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDuplicate(pkg)}
                      disabled={duplicatingId === pkg.id}
                      title="Duplicar paquete"
                      className="h-8 w-8 p-0"
                    >
                      {duplicatingId === pkg.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingPackage(pkg);
                        setIsBuilderOpen(true);
                      }}
                      title="Editar paquete"
                      className="h-8 w-8 p-0"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDeletePackageId(pkg.id)}
                      title="Eliminar paquete"
                      className="h-8 w-8 p-0 text-destructive hover:bg-danger-tint hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal para elegir salida al cotizar */}
      {quoteDepartureModalPkg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl space-y-4">
            <div>
              <h3 className="text-base font-bold text-foreground">
                Selecciona una salida para cotizar
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {quoteDepartureModalPkg.title} · {quoteDepartureModalPkg.destination}
              </p>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {getActiveFutureDepartures(
                resolvePackageDepartures(quoteDepartureModalPkg),
                undefined,
                quoteDepartureModalPkg.expiresAt
              ).map(
                (dep: TravelPackageDeparture, idx: number) => (
                  <button
                    key={dep.id}
                    type="button"
                    onClick={() => {
                      const target = quoteDepartureModalPkg;
                      setQuoteDepartureModalPkg(null);
                      handleQuoteWithPackage(target, dep.id);
                    }}
                    className="w-full flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3 text-left hover:border-primary hover:bg-brand-tint transition-all"
                  >
                    <div>
                      <div className="text-xs font-bold text-foreground">
                        Salida {idx + 1}: {dep.startDate} al {dep.endDate}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {dep.nights} noches
                        {dep.spots !== null && dep.spots !== undefined
                          ? ` · ${dep.spots} cupos`
                          : ""}
                      </div>
                    </div>
                    <div className="text-sm font-black text-primary">
                      {dep.totals
                        ? formatCurrency(dep.totals.finalTotal, quoteDepartureModalPkg.currency)
                        : ""}
                    </div>
                  </button>
                )
              )}
            </div>
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQuoteDepartureModalPkg(null)}
              >
                Cancelar
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de importación CSV/JSON en borrador */}
      <ImportPackagesModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImported={(count) => {
          setIsImportOpen(false);
          setStatusFilter("draft");
          toast(
            `${count} ${count === 1 ? "paquete importado" : "paquetes importados"} en borrador`,
            "success"
          );
          void fetchPackages();
        }}
      />

      {/* ConfirmDialog para eliminar paquete */}
      <ConfirmDialog
        isOpen={Boolean(deletePackageId)}
        onClose={() => setDeletePackageId(null)}
        onConfirm={handleDelete}
        title="¿Eliminar paquete turístico?"
        message="Esta acción eliminará la plantilla de este paquete turístico. Las cotizaciones o viajes generados previamente a partir de este paquete no se verán afectados."
        confirmText="Eliminar Paquete"
        cancelText="Cancelar"
        variant="danger"
        loading={deleting}
      />
      </div>
    </div>
  );
}
