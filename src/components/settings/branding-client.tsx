"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Inbox } from "lucide-react";
import {
  ACCENT_PRESETS,
  DEFAULT_BRANDING,
  isValidHex,
  resolveAccentSet,
  resolveNavAccentSet,
  type AccentSet,
  type Branding,
  type SidebarTone,
} from "@/lib/branding";
import {
  CURRENCY_GROUPS,
  CURRENCY_OPTIONS,
  DEFAULT_CURRENCY,
  type Currency,
} from "@/lib/money";
import { cn } from "@/lib/utils";
import { useResolvedTheme } from "@/components/use-theme";
import { BrandLogo } from "@/components/brand-mark";
import { navItemClass } from "@/components/app-nav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { Textarea } from "@/components/ui/textarea";
import type { AgencyBranding } from "@/lib/travel/types";

/** Los tokens del acento, para sobreescribirlos SOLO dentro de una caja. */
function accentVars(s: AccentSet): React.CSSProperties {
  return {
    "--accent": s.accent,
    "--accent-hover": s.hover,
    "--accent-soft": s.soft,
    "--accent-tint": s.tint,
    "--accent-text": s.text,
    "--accent-fg": s.fg,
  } as React.CSSProperties;
}

export function BrandingClient({
  favicon = null,
  kicker = "CRM · WhatsApp",
}: {
  /** 028 — La etiqueta bajo el logo, la misma que enseña el menú. */
  kicker?: string;
  /**
   * Logo subido, solo para la vista previa: se sube y se quita en su propia
   * tarjeta. Llega del servidor y no del fetch de abajo a propósito: esa
   * tarjeta hace `router.refresh()` al subir o quitar, la página vuelve a
   * pasar la prop y la vista previa cambia sin recargar. Leído una sola vez
   * al montar, se quedaría con el logo de antes.
   */
  favicon?: Branding["favicon"];
}) {
  const router = useRouter();
  const mode = useResolvedTheme();
  const [name, setName] = useState("");
  const [accent, setAccent] = useState<string>(DEFAULT_BRANDING.accent);
  const [currency, setCurrency] = useState<Currency>(DEFAULT_CURRENCY);
  const [sidebarTone, setSidebarTone] = useState<SidebarTone>("dark");
  const [agency, setAgency] = useState<AgencyBranding>({
    profitability: 75,
    freelanceCommission: 10,
  });
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/settings/branding")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { branding: Branding } | null) => {
        if (d) {
          setName(d.branding.name);
          setAccent(d.branding.accent);
          if (d.branding.currency) setCurrency(d.branding.currency);
          setSidebarTone(d.branding.sidebarTone === "light" ? "light" : "dark");
          if (d.branding.agency) setAgency(d.branding.agency);
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  const isPreset = accent.toLowerCase() in ACCENT_PRESETS;
  // La vista previa muestra el acento tal como se verá en el tema activo: los
  // presets están pensados para fondo claro y en oscuro se aclaran. La barra
  // lateral es azul marino en los dos temas y lleva su propio cálculo.
  const previewSet = resolveAccentSet(accent, mode);
  const navSet = resolveNavAccentSet(accent);

  async function save() {
    setSaving(true);
    setError(null);
    setSaved(false);
    const res = await fetch("/api/settings/branding", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: name.trim(), accent, currency, sidebarTone, agency }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      const data = (await res?.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      setError(data?.error?.message ?? "No se pudo guardar");
      return;
    }
    setSaved(true);
    // Re-renderiza el árbol server (layout raíz inyecta el acento y el título)
    router.refresh();
  }

  if (!loaded) return <p className="text-sm text-text-3">Cargando…</p>;

  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Marca del CRM</CardTitle>
          <CardDescription>
            Este CRM es tuyo: ponle el nombre de tu negocio y tu color. Se
            reflejan en toda la interfaz y en la pantalla de inicio de sesión.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="brand-name">Nombre</Label>
            <Input
              id="brand-name"
              maxLength={30}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Vocero"
              className="max-w-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="brand-currency">Moneda del negocio</Label>
            <select
              id="brand-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Currency)}
              className="h-9 max-w-xs rounded-md border border-input bg-card px-2 text-sm"
            >
              {CURRENCY_GROUPS.map((g) => (
                <optgroup key={g.id} label={g.label}>
                  {CURRENCY_OPTIONS.filter((c) => c.group === g.id).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} · {c.name} ({c.where})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="text-xs text-text-3">
              Es la única que el Pipeline suma. Los montos capturados en otra
              moneda se muestran, pero quedan fuera del total de su columna.
            </p>
          </div>

          <div className="space-y-2">
            <Label>Color de acento</Label>
            <div className="flex flex-wrap items-center gap-2">
              {Object.entries(ACCENT_PRESETS).map(([hex, preset]) => (
                <button
                  key={hex}
                  onClick={() => setAccent(hex)}
                  title={preset.label}
                  aria-label={preset.label}
                  className={cn(
                    "flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                    accent.toLowerCase() === hex
                      ? "border-text-2 bg-secondary"
                      : "border-border-strong hover:bg-accent"
                  )}
                >
                  <span
                    className="h-4 w-4 rounded-full"
                    style={{ background: resolveAccentSet(hex, mode).accent }}
                  />
                  {preset.label}
                </button>
              ))}
              <label
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                  !isPreset ? "border-text-2 bg-secondary" : "border-border-strong hover:bg-accent"
                )}
              >
                <input
                  type="color"
                  value={isValidHex(accent) ? accent : DEFAULT_BRANDING.accent}
                  onChange={(e) => setAccent(e.target.value)}
                  className="h-4 w-4 cursor-pointer appearance-none border-0 bg-transparent p-0"
                />
                Personalizado
              </label>
            </div>
            <p className="text-xs text-text-3">
              Con un color personalizado, los tonos derivados (hover, fondos
              suaves) se calculan solos y se ajusta el contraste.
            </p>
          </div>

          <div className="space-y-2">
            <Label>Color de la barra lateral</Label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSidebarTone("dark")}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                  sidebarTone === "dark"
                    ? "border-text-2 bg-secondary text-foreground"
                    : "border-border-strong hover:bg-accent"
                )}
              >
                <span className="h-4 w-4 rounded-full border border-border-strong bg-[#0b1327]" />
                Oscura (azul marino)
              </button>
              <button
                type="button"
                onClick={() => setSidebarTone("light")}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                  sidebarTone === "light"
                    ? "border-text-2 bg-secondary text-foreground"
                    : "border-border-strong hover:bg-accent"
                )}
              >
                <span className="h-4 w-4 rounded-full border border-border-strong bg-card" />
                Clara (sigue el tema)
              </button>
            </div>
            <p className="text-xs text-text-3">
              También puedes contraer la barra lateral a solo íconos desde el botón en la parte superior del menú.
            </p>
          </div>

          {/* Vista previa: refleja en vivo el color de acento y el tono elegido
              para la barra lateral (oscura azul marino o clara). */}
          <div
            aria-label="Vista previa de la marca"
            className="flex flex-col overflow-hidden rounded-md border border-border-strong sm:flex-row"
          >
            <div
              className={cn(
                "shrink-0 p-3 text-foreground sm:w-60",
                sidebarTone === "dark"
                  ? "nav-dark bg-subtle"
                  : "bg-card"
              )}
              style={accentVars(sidebarTone === "dark" ? navSet : previewSet)}
            >
              <div className="px-2 pt-0.5">
                <BrandLogo
                  branding={{ name: name.trim() || DEFAULT_BRANDING.name, accent, favicon }}
                />
                <span className="kicker mt-2 block">{kicker}</span>
              </div>
              <span className={cn(navItemClass(true), "mt-3")}>
                <Inbox className="h-[17px] w-[17px] text-brand" strokeWidth={1.8} />
                <span className="flex-1">Bandeja</span>
              </span>
            </div>
            <div
              className="flex flex-1 items-center justify-center border-t border-border-strong bg-background p-4 sm:border-l sm:border-t-0"
              style={accentVars(previewSet)}
            >
              <span className="rounded-full bg-brand px-3.5 py-1.5 text-xs font-semibold text-brand-fg shadow-sm">
                Botón de ejemplo
              </span>
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          {saved && <p className="text-sm" style={{ color: previewSet.text }}>Marca guardada ✓</p>}
          <Button disabled={saving || !name.trim()} onClick={() => void save()}>
            {saving ? "Guardando…" : "Guardar marca"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Datos Comerciales y Legales de la Agencia</CardTitle>
          <CardDescription>
            Información que aparecerá en tus cotizaciones, confirmaciones de reserva, recibos de caja y vouchers generados en PDF.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="agency-slogan">Slogan comercial</Label>
              <Input
                id="agency-slogan"
                value={agency.slogan ?? ""}
                onChange={(e) => setAgency({ ...agency, slogan: e.target.value })}
                placeholder="Tu mejor experiencia de viaje"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agency-nit">NIT / Identificación fiscal</Label>
              <Input
                id="agency-nit"
                value={agency.nit ?? ""}
                onChange={(e) => setAgency({ ...agency, nit: e.target.value })}
                placeholder="900.123.456-7"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="agency-rnt">Registro Nacional de Turismo (RNT)</Label>
              <Input
                id="agency-rnt"
                value={agency.rnt ?? ""}
                onChange={(e) => setAgency({ ...agency, rnt: e.target.value })}
                placeholder="Ej. RNT 12345"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agency-advisor">Asesor por defecto</Label>
              <Input
                id="agency-advisor"
                value={agency.advisorName ?? ""}
                onChange={(e) => setAgency({ ...agency, advisorName: e.target.value })}
                placeholder="Nombre del asesor principal"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="agency-bank">Entidad Bancaria</Label>
              <Input
                id="agency-bank"
                value={agency.bankEntity ?? ""}
                onChange={(e) => setAgency({ ...agency, bankEntity: e.target.value })}
                placeholder="Ej. Bancolombia, BBVA"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agency-account">Cuenta Bancaria</Label>
              <Input
                id="agency-account"
                value={agency.bankAccount ?? ""}
                onChange={(e) => setAgency({ ...agency, bankAccount: e.target.value })}
                placeholder="Ahorros No. 123-456789-01"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="agency-phone">Teléfono de atención principal</Label>
              <Input
                id="agency-phone"
                value={agency.phone ?? ""}
                onChange={(e) => setAgency({ ...agency, phone: e.target.value })}
                placeholder="+57 300 123 4567"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agency-phone2">Teléfono secundario (opcional)</Label>
              <Input
                id="agency-phone2"
                value={agency.phone2 ?? ""}
                onChange={(e) => setAgency({ ...agency, phone2: e.target.value })}
                placeholder="+57 301 987 6543"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="agency-email">Email de reservas principal</Label>
              <Input
                id="agency-email"
                type="email"
                value={agency.email ?? ""}
                onChange={(e) => setAgency({ ...agency, email: e.target.value })}
                placeholder="reservas@agencia.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agency-email2">Email secundario / soporte (opcional)</Label>
              <Input
                id="agency-email2"
                type="email"
                value={agency.email2 ?? ""}
                onChange={(e) => setAgency({ ...agency, email2: e.target.value })}
                placeholder="soporte@agencia.com"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="agency-address">Dirección física</Label>
              <Input
                id="agency-address"
                value={agency.address ?? ""}
                onChange={(e) => setAgency({ ...agency, address: e.target.value })}
                placeholder="Calle 100 #15-20, Of. 501"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agency-city">Ciudad / País</Label>
              <Input
                id="agency-city"
                value={agency.city ?? ""}
                onChange={(e) => setAgency({ ...agency, city: e.target.value })}
                placeholder="Medellín, Colombia"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="agency-website">Sitio web oficial (opcional)</Label>
            <Input
              id="agency-website"
              type="url"
              value={agency.website ?? ""}
              onChange={(e) => setAgency({ ...agency, website: e.target.value })}
              placeholder="https://www.agencia.com"
            />
          </div>

          <div className="pt-2 border-t">
            <span className="text-xs font-bold text-text-2 uppercase tracking-wide block mb-3">
              Redes Sociales y Canales Digitales
            </span>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="agency-wa">WhatsApp comercial</Label>
                <Input
                  id="agency-wa"
                  value={agency.socialMedia?.whatsapp ?? ""}
                  onChange={(e) =>
                    setAgency({
                      ...agency,
                      socialMedia: {
                        ...agency.socialMedia,
                        whatsapp: e.target.value,
                      },
                    })
                  }
                  placeholder="+57 300 123 4567"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="agency-ig">Instagram</Label>
                <Input
                  id="agency-ig"
                  value={agency.socialMedia?.instagram ?? ""}
                  onChange={(e) =>
                    setAgency({
                      ...agency,
                      socialMedia: {
                        ...agency.socialMedia,
                        instagram: e.target.value,
                      },
                    })
                  }
                  placeholder="@tuagencia"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="agency-fb">Facebook</Label>
                <Input
                  id="agency-fb"
                  value={agency.socialMedia?.facebook ?? ""}
                  onChange={(e) =>
                    setAgency({
                      ...agency,
                      socialMedia: {
                        ...agency.socialMedia,
                        facebook: e.target.value,
                      },
                    })
                  }
                  placeholder="facebook.com/tuagencia"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="agency-profitability">Margen de rentabilidad base (%)</Label>
              <Input
                id="agency-profitability"
                type="number"
                min={1}
                max={99}
                value={agency.profitability ?? 75}
                onChange={(e) =>
                  setAgency({ ...agency, profitability: parseFloat(e.target.value) || 0 })
                }
              />
              <p className="text-xs text-text-3">Divisor de margen comercial para tarifas netas.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agency-commission">Comisión freelance base (%)</Label>
              <Input
                id="agency-commission"
                type="number"
                min={0}
                max={100}
                value={agency.freelanceCommission ?? 10}
                onChange={(e) =>
                  setAgency({ ...agency, freelanceCommission: parseFloat(e.target.value) || 0 })
                }
              />
              <p className="text-xs text-text-3">Porcentaje de comisión para liquidación de asesores.</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="agency-policies">Políticas generales predeterminadas</Label>
            <Textarea
              id="agency-policies"
              rows={3}
              value={agency.generalPolicies ?? ""}
              onChange={(e) => setAgency({ ...agency, generalPolicies: e.target.value })}
              placeholder="Cancelaciones, condiciones de equipaje, requerimientos de visado..."
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="agency-confirmation">Confirmación de reserva predeterminada</Label>
            <Textarea
              id="agency-confirmation"
              rows={3}
              value={agency.bookingConfirmation ?? ""}
              onChange={(e) => setAgency({ ...agency, bookingConfirmation: e.target.value })}
              placeholder="Instrucciones al confirmar viaje, tiempos de emisión..."
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          {saved && <p className="text-sm text-emerald-600 font-semibold">Datos guardados ✓</p>}
          <Button disabled={saving} onClick={() => void save()}>
            {saving ? "Guardando…" : "Guardar datos de agencia"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle>Colores del PDF de Cotización</CardTitle>
              <CardDescription>
                Personaliza la paleta cromática con la que se generarán tus propuestas y cotizaciones en PDF.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setAgency({
                  ...agency,
                  theme: {
                    ...(agency.theme || {}),
                    pdfNavy: "#0B3B60",
                    pdfAccent: "#eab308",
                    pdfBackground: "#f8fafc",
                    pdfTextPrimary: "#1e293b",
                    pdfTextSecondary: "#64748b",
                  },
                });
              }}
              className="text-xs shrink-0 self-start sm:self-auto"
            >
              Restaurar Defaults
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            {/* Controles de color */}
            <div className="space-y-4">
              {[
                {
                  key: "pdfNavy",
                  label: "Color Principal (Portada y Encabezados)",
                  value: agency.theme?.pdfNavy || "#0B3B60",
                },
                {
                  key: "pdfAccent",
                  label: "Color de Acento (Precios y Destacados)",
                  value: agency.theme?.pdfAccent || "#eab308",
                },
                {
                  key: "pdfBackground",
                  label: "Fondo Alterno (Cajas y Secciones)",
                  value: agency.theme?.pdfBackground || "#f8fafc",
                },
                {
                  key: "pdfTextPrimary",
                  label: "Texto Principal (Títulos y Totales)",
                  value: agency.theme?.pdfTextPrimary || "#1e293b",
                },
                {
                  key: "pdfTextSecondary",
                  label: "Texto Secundario (Detalles y Fechas)",
                  value: agency.theme?.pdfTextSecondary || "#64748b",
                },
              ].map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <Label htmlFor={`theme-${field.key}`}>{field.label}</Label>
                  <div className="flex gap-2.5 items-center">
                    <input
                      type="color"
                      id={`theme-color-${field.key}`}
                      value={field.value}
                      onChange={(e) =>
                        setAgency({
                          ...agency,
                          theme: {
                            ...(agency.theme || {}),
                            [field.key]: e.target.value,
                          },
                        })
                      }
                      className="h-9 w-10 cursor-pointer rounded border border-input p-0.5 bg-card shrink-0"
                    />
                    <Input
                      id={`theme-${field.key}`}
                      maxLength={7}
                      value={field.value}
                      onChange={(e) =>
                        setAgency({
                          ...agency,
                          theme: {
                            ...(agency.theme || {}),
                            [field.key]: e.target.value,
                          },
                        })
                      }
                      className="font-mono text-xs uppercase"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Vista Previa Interactiva */}
            <div className="flex flex-col items-center justify-center p-4 rounded-xl border bg-subtle">
              <span className="text-[10px] font-black uppercase tracking-wider text-text-3 mb-3 block text-center">
                Vista Previa del Documento PDF
              </span>
              <div className="w-full max-w-sm rounded-lg border bg-card shadow-lg overflow-hidden text-xs">
                {/* Cabecera SVG Simulada */}
                <div
                  className="p-4 text-white relative"
                  style={{
                    backgroundColor: agency.theme?.pdfNavy || "#0B3B60",
                  }}
                >
                  <div
                    className="w-20 h-1.5 rounded mb-2"
                    style={{
                      backgroundColor: agency.theme?.pdfAccent || "#eab308",
                    }}
                  />
                  <div className="flex justify-between items-center">
                    <span className="font-bold uppercase tracking-wider text-[11px]">
                      {name.trim() || "Agencia de Viajes"}
                    </span>
                    <span className="text-[10px] opacity-80 font-mono">COTIZACIÓN</span>
                  </div>
                </div>

                {/* Cuerpo del PDF Simulado */}
                <div className="p-4 space-y-3">
                  <div
                    className="flex justify-between items-baseline border-b pb-2"
                    style={{
                      borderColor: agency.theme?.pdfBackground || "#f8fafc",
                    }}
                  >
                    <span
                      className="font-bold text-sm"
                      style={{
                        color: agency.theme?.pdfTextPrimary || "#1e293b",
                      }}
                    >
                      Cancún Todo Incluido
                    </span>
                    <span
                      className="font-bold text-base"
                      style={{
                        color: agency.theme?.pdfAccent || "#eab308",
                      }}
                    >
                      $ 4.850.000 COP
                    </span>
                  </div>

                  <div
                    className="p-3 rounded-md border"
                    style={{
                      backgroundColor: agency.theme?.pdfBackground || "#f8fafc",
                    }}
                  >
                    <div
                      className="font-bold mb-0.5"
                      style={{
                        color: agency.theme?.pdfTextPrimary || "#1e293b",
                      }}
                    >
                      Día 1: Vuelo Directo + Traslado
                    </div>
                    <div
                      className="text-[11px]"
                      style={{
                        color: agency.theme?.pdfTextSecondary || "#64748b",
                      }}
                    >
                      Avianca AV-302 · Hotel Riu Palace Cancún
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          {saved && <p className="text-sm text-emerald-600 font-semibold">Colores guardados ✓</p>}
          <Button disabled={saving} onClick={() => void save()}>
            {saving ? "Guardando…" : "Guardar colores de PDF"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
