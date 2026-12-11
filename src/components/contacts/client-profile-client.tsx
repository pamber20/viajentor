"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  FileText,
  HeartPulse,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Plane,
  Plus,
  Save,
  ShieldAlert,
  Ticket,
  Trash2,
  User,
  Users,
  Utensils,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_LABELS,
  getDocumentExpiryStatus,
  type ClientCompanion,
  type ClientDocumentCategory,
  type ClientDocumentRecord,
  type ClientTravelProfile,
} from "@/lib/travel/client-profile";
import { formatCurrency } from "@/lib/travel/pricing";
import type { ClientFullProfileDto } from "@/server/travel/client-profile";

type ProfileTab = "preferences" | "documents" | "quotes" | "trips";

function ExpiryBadge({ expiresAt }: { expiresAt?: string | null }) {
  const { status, daysRemaining } = getDocumentExpiryStatus(expiresAt);
  if (status === "unknown") return null;
  if (status === "expired") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-danger-tint border border-danger-soft px-2.5 py-0.5 text-[11px] font-semibold text-danger-text">
        <ShieldAlert className="h-3 w-3" />
        Vencido
      </span>
    );
  }
  if (status === "expiring_soon") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-warning-tint border border-warning-soft px-2.5 py-0.5 text-[11px] font-semibold text-warning-text">
        <AlertTriangle className="h-3 w-3" />
        Vence en {daysRemaining} días
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-success-tint border border-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success-text">
      <CheckCircle2 className="h-3 w-3" />
      Vigente
    </span>
  );
}

export function ClientProfileClient({
  initialProfile,
}: {
  initialProfile: ClientFullProfileDto;
}) {
  const { toast } = useToast();

  const [profileData, setProfileData] = useState<ClientFullProfileDto>(initialProfile);
  const [activeTab, setActiveTab] = useState<ProfileTab>("preferences");
  const [saving, setSaving] = useState(false);

  // Datos básicos editables
  const [name, setName] = useState(initialProfile.contact.name);
  const [email, setEmail] = useState(initialProfile.contact.email ?? "");
  const [notes, setNotes] = useState(initialProfile.contact.notes ?? "");

  // Perfil de viaje editable
  const [travelProfile, setTravelProfile] = useState<ClientTravelProfile>(
    initialProfile.travelProfile
  );

  const passportExpiry = getDocumentExpiryStatus(travelProfile.passport.expiresAt);

  function updatePreferences(patch: Partial<ClientTravelProfile["preferences"]>) {
    setTravelProfile((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  }

  function updateSpecialNeeds(patch: Partial<ClientTravelProfile["specialNeeds"]>) {
    setTravelProfile((prev) => ({
      ...prev,
      specialNeeds: { ...prev.specialNeeds, ...patch },
    }));
  }

  function updatePassport(patch: Partial<ClientTravelProfile["passport"]>) {
    setTravelProfile((prev) => ({
      ...prev,
      passport: { ...prev.passport, ...patch },
    }));
  }

  function updateEmergencyContact(
    patch: Partial<ClientTravelProfile["emergencyContact"]>
  ) {
    setTravelProfile((prev) => ({
      ...prev,
      emergencyContact: { ...prev.emergencyContact, ...patch },
    }));
  }

  function addDocument() {
    const nextDoc: ClientDocumentRecord = {
      id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      category: "visa",
      label: "Visa / Documento",
      documentNumber: "",
      issuingCountry: "",
      expiresAt: "",
      notes: "",
    };
    setTravelProfile((prev) => ({
      ...prev,
      documents: [...prev.documents, nextDoc],
    }));
  }

  function updateDocument(id: string, patch: Partial<ClientDocumentRecord>) {
    setTravelProfile((prev) => ({
      ...prev,
      documents: prev.documents.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  }

  function removeDocument(id: string) {
    setTravelProfile((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== id),
    }));
  }

  function addCompanion() {
    const nextComp: ClientCompanion = {
      id: `comp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: "",
      relationship: "",
      documentNumber: "",
      birthDate: "",
      notes: "",
    };
    setTravelProfile((prev) => ({
      ...prev,
      companions: [...prev.companions, nextComp],
    }));
  }

  function updateCompanion(id: string, patch: Partial<ClientCompanion>) {
    setTravelProfile((prev) => ({
      ...prev,
      companions: prev.companions.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }

  function removeCompanion(id: string) {
    setTravelProfile((prev) => ({
      ...prev,
      companions: prev.companions.filter((c) => c.id !== id),
    }));
  }

  async function handleSave() {
    setSaving(true);
    try {
      const cleanedProfile: ClientTravelProfile = {
        ...travelProfile,
        documents: travelProfile.documents.filter((d) => d.label.trim().length > 0),
        companions: travelProfile.companions.filter((c) => c.name.trim().length > 0),
      };

      const res = await fetch(`/api/contacts/${profileData.contact.id}/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || profileData.contact.name,
          email: email.trim() || null,
          notes: notes.trim() || null,
          travelProfile: cleanedProfile,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || data.error || "No se pudo guardar la ficha");
      }
      if (data.profile) {
        setProfileData(data.profile);
        setTravelProfile(data.profile.travelProfile);
      }
      toast("Ficha única del cliente guardada con éxito", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Error al guardar la ficha", "error");
    } finally {
      setSaving(false);
    }
  }

  const tabs: { id: ProfileTab; label: string; count?: number }[] = [
    { id: "preferences", label: "Preferencias y Notas" },
    {
      id: "documents",
      label: "Pasaporte y Documentos",
      count:
        (travelProfile.passport.number ? 1 : 0) + travelProfile.documents.length,
    },
    { id: "quotes", label: "Propuestas", count: profileData.quotes.length },
    { id: "trips", label: "Historial de Viajes", count: profileData.trips.length },
  ];

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-background">
      {/* Cabecera */}
      <div className="border-b border-border bg-card px-4 py-4 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/contacts"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
                title="Volver a Contactos"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-tint text-brand font-bold text-base">
                {name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-bold tracking-tight text-foreground truncate">
                    {name}
                  </h1>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                    {profileData.contact.channel}
                  </span>
                  <ExpiryBadge expiresAt={travelProfile.passport.expiresAt} />
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-0.5">
                  {profileData.contact.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {profileData.contact.phone}
                    </span>
                  )}
                  {email && (
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3 w-3" />
                      {email}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {profileData.conversationId && (
                <Link href={`/inbox?contact=${profileData.contact.id}`}>
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Abrir chat
                  </Button>
                </Link>
              )}
              <Link href={`/quotes?contactId=${profileData.contact.id}`}>
                <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                  <FileText className="h-3.5 w-3.5" />
                  Nueva propuesta
                </Button>
              </Link>
              <Button
                size="sm"
                disabled={saving}
                onClick={() => void handleSave()}
                className="gap-1.5 text-xs"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {saving ? "Guardando..." : "Guardar ficha"}
              </Button>
            </div>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-border bg-subtle px-3.5 py-2.5">
              <div className="text-[11px] font-semibold uppercase text-muted-foreground">
                Propuestas
              </div>
              <div className="text-lg font-extrabold text-foreground mt-0.5">
                {profileData.metrics.totalQuotes}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-subtle px-3.5 py-2.5">
              <div className="text-[11px] font-semibold uppercase text-muted-foreground">
                Viajes confirmados
              </div>
              <div className="text-lg font-extrabold text-foreground mt-0.5">
                {profileData.metrics.totalTrips}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-subtle px-3.5 py-2.5">
              <div className="text-[11px] font-semibold uppercase text-muted-foreground">
                Total abonado
              </div>
              <div className="text-lg font-extrabold text-success-text mt-0.5">
                {formatCurrency(profileData.metrics.totalPaidCop, "COP")}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-subtle px-3.5 py-2.5">
              <div className="text-[11px] font-semibold uppercase text-muted-foreground">
                Pasaporte
              </div>
              <div className="text-sm font-bold text-foreground mt-1 truncate">
                {travelProfile.passport.number
                  ? passportExpiry.status === "expired"
                    ? "Vencido"
                    : passportExpiry.status === "expiring_soon"
                    ? `Vence en ${passportExpiry.daysRemaining}d`
                    : travelProfile.passport.number
                  : "Sin registrar"}
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pt-1">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-brand text-white shadow-sm"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        active ? "bg-white/20 text-white" : "bg-muted text-foreground"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Contenido de pestañas */}
      <div className="mx-auto w-full max-w-6xl p-4 sm:p-6 space-y-6">
        {activeTab === "preferences" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Datos de contacto y preferencias */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-brand" />
                <h2 className="text-sm font-bold text-foreground">
                  Datos de contacto y preferencias de viaje
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Nombre completo
                  </label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Correo electrónico
                  </label>
                  <Input
                    type="email"
                    placeholder="cliente@correo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Aerolínea preferida
                  </label>
                  <Input
                    placeholder="Ej: Avianca, LATAM, Copa"
                    value={travelProfile.preferences.preferredAirline}
                    onChange={(e) =>
                      updatePreferences({ preferredAirline: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Preferencia de asiento
                  </label>
                  <Input
                    placeholder="Ej: Ventana, pasillo, salida de emergencia"
                    value={travelProfile.preferences.seatPreference}
                    onChange={(e) =>
                      updatePreferences({ seatPreference: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Acomodación / Hotel preferido
                  </label>
                  <Input
                    placeholder="Ej: Resort 5★, cama King, vista al mar"
                    value={travelProfile.preferences.roomPreference}
                    onChange={(e) =>
                      updatePreferences({ roomPreference: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Plan alimenticio preferido
                  </label>
                  <Input
                    placeholder="Ej: Todo Incluido, Solo Desayuno"
                    value={travelProfile.preferences.boardBasis}
                    onChange={(e) => updatePreferences({ boardBasis: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Presupuesto habitual
                  </label>
                  <Input
                    placeholder="Ej: $4M - $8M COP por persona"
                    value={travelProfile.preferences.budgetRange}
                    onChange={(e) => updatePreferences({ budgetRange: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Destinos de interés
                  </label>
                  <Input
                    placeholder="Ej: Caribe, Europa, Cruceros"
                    value={travelProfile.preferences.favoriteDestinations}
                    onChange={(e) =>
                      updatePreferences({ favoriteDestinations: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  Notas generales del cliente
                </label>
                <Textarea
                  rows={3}
                  placeholder="Observaciones comerciales, fechas especiales (aniversario, cumpleaños)..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            {/* Notas dietéticas, movilidad, médicas y emergencia */}
            <div className="space-y-5">
              <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Utensils className="h-4 w-4 text-warning-text" />
                  <h2 className="text-sm font-bold text-foreground">
                    Notas dietéticas, de movilidad y médicas
                  </h2>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Notas dietéticas / alergias alimentarias
                  </label>
                  <Textarea
                    rows={2}
                    placeholder="Ej: Vegetariano, celíaco, alergia a mariscos o frutos secos..."
                    value={travelProfile.specialNeeds.dietaryNotes}
                    onChange={(e) =>
                      updateSpecialNeeds({ dietaryNotes: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Movilidad y asistencia especial
                  </label>
                  <Textarea
                    rows={2}
                    placeholder="Ej: Silla de ruedas en aeropuerto, habitación en primer piso, asistencia para adulto mayor..."
                    value={travelProfile.specialNeeds.mobilityNotes}
                    onChange={(e) =>
                      updateSpecialNeeds({ mobilityNotes: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Notas médicas / medicamentos relevantes
                  </label>
                  <Textarea
                    rows={2}
                    placeholder="Ej: Requiere refrigeración de insulina, presión arterial, seguro especial..."
                    value={travelProfile.specialNeeds.medicalNotes}
                    onChange={(e) =>
                      updateSpecialNeeds({ medicalNotes: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <HeartPulse className="h-4 w-4 text-danger-text" />
                  <h2 className="text-sm font-bold text-foreground">
                    Contacto de emergencia
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">
                      Nombre
                    </label>
                    <Input
                      placeholder="Nombre completo"
                      value={travelProfile.emergencyContact.name}
                      onChange={(e) =>
                        updateEmergencyContact({ name: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">
                      Parentesco
                    </label>
                    <Input
                      placeholder="Ej: Esposa, Hijo"
                      value={travelProfile.emergencyContact.relationship}
                      onChange={(e) =>
                        updateEmergencyContact({ relationship: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">
                      Teléfono
                    </label>
                    <Input
                      placeholder="+57 300..."
                      value={travelProfile.emergencyContact.phone}
                      onChange={(e) =>
                        updateEmergencyContact({ phone: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Acompañantes frecuentes */}
            <div className="lg:col-span-2 rounded-xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-brand" />
                  <h2 className="text-sm font-bold text-foreground">
                    Acompañantes frecuentes ({travelProfile.companions.length})
                  </h2>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addCompanion}
                  className="gap-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar acompañante
                </Button>
              </div>

              {travelProfile.companions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Aún no hay acompañantes registrados (pareja, hijos o grupo habitual de viaje).
                </p>
              ) : (
                <div className="space-y-3">
                  {travelProfile.companions.map((comp) => (
                    <div
                      key={comp.id}
                      className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 rounded-lg border border-border/80 bg-subtle p-3 items-end"
                    >
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-muted-foreground">
                          Nombre *
                        </label>
                        <Input
                          placeholder="Nombre completo"
                          value={comp.name}
                          onChange={(e) =>
                            updateCompanion(comp.id, { name: e.target.value })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-muted-foreground">
                          Parentesco
                        </label>
                        <Input
                          placeholder="Ej: Cónyuge, Hijo"
                          value={comp.relationship}
                          onChange={(e) =>
                            updateCompanion(comp.id, { relationship: e.target.value })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-muted-foreground">
                          Documento / Pasaporte
                        </label>
                        <Input
                          placeholder="Número"
                          value={comp.documentNumber}
                          onChange={(e) =>
                            updateCompanion(comp.id, { documentNumber: e.target.value })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-muted-foreground">
                          Fecha nacimiento
                        </label>
                        <Input
                          type="date"
                          value={comp.birthDate}
                          onChange={(e) =>
                            updateCompanion(comp.id, { birthDate: e.target.value })
                          }
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Input
                          placeholder="Notas (ej: alergias)"
                          value={comp.notes}
                          onChange={(e) =>
                            updateCompanion(comp.id, { notes: e.target.value })
                          }
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeCompanion(comp.id)}
                          className="h-9 w-9 p-0 text-danger-text hover:bg-danger-tint shrink-0"
                          title="Eliminar acompañante"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "documents" && (
          <div className="space-y-5">
            {/* Pasaporte principal */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    Pasaporte principal
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Se muestra alerta automática cuando el pasaporte está vencido o a menos de 6 meses de expirar.
                  </p>
                </div>
                <ExpiryBadge expiresAt={travelProfile.passport.expiresAt} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Número de pasaporte
                  </label>
                  <Input
                    placeholder="Ej: AP123456"
                    value={travelProfile.passport.number}
                    onChange={(e) => updatePassport({ number: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    País emisor
                  </label>
                  <Input
                    placeholder="Ej: Colombia"
                    value={travelProfile.passport.issuingCountry}
                    onChange={(e) => updatePassport({ issuingCountry: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Nacionalidad
                  </label>
                  <Input
                    placeholder="Ej: Colombiana"
                    value={travelProfile.passport.nationality}
                    onChange={(e) => updatePassport({ nationality: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Fecha de expedición
                  </label>
                  <Input
                    type="date"
                    value={travelProfile.passport.issuedAt}
                    onChange={(e) => updatePassport({ issuedAt: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Fecha de vencimiento
                  </label>
                  <Input
                    type="date"
                    value={travelProfile.passport.expiresAt}
                    onChange={(e) => updatePassport({ expiresAt: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">
                    Notas / observaciones del pasaporte
                  </label>
                  <Input
                    placeholder="Ej: Doble nacionalidad, visa americana vigente..."
                    value={travelProfile.passport.notes}
                    onChange={(e) => updatePassport({ notes: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Otros documentos (campos de texto, sin imágenes) */}
            <div className="rounded-xl border border-border bg-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    Otros documentos de viaje ({travelProfile.documents.length})
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Registra en texto los números, fechas de vigencia y notas de visas, cédula, vacunas (fiebre amarilla) o seguros.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addDocument}
                  className="gap-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar documento
                </Button>
              </div>

              {travelProfile.documents.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No hay documentos adicionales registrados todavía.
                </p>
              ) : (
                <div className="space-y-3">
                  {travelProfile.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="rounded-lg border border-border/80 bg-subtle p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <select
                            value={doc.category}
                            onChange={(e) =>
                              updateDocument(doc.id, {
                                category: e.target.value as ClientDocumentCategory,
                              })
                            }
                            className="h-8 rounded-md border border-input bg-card px-2 text-xs font-semibold"
                          >
                            {DOCUMENT_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {DOCUMENT_CATEGORY_LABELS[cat]}
                              </option>
                            ))}
                          </select>
                          <ExpiryBadge expiresAt={doc.expiresAt} />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeDocument(doc.id)}
                          className="h-8 px-2 text-xs text-danger-text hover:bg-danger-tint"
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1" />
                          Quitar
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground">
                            Nombre / Descripción *
                          </label>
                          <Input
                            placeholder="Ej: Visa Americana B1/B2"
                            value={doc.label}
                            onChange={(e) =>
                              updateDocument(doc.id, { label: e.target.value })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground">
                            Número / Código
                          </label>
                          <Input
                            placeholder="Número de documento"
                            value={doc.documentNumber}
                            onChange={(e) =>
                              updateDocument(doc.id, { documentNumber: e.target.value })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground">
                            País / Entidad
                          </label>
                          <Input
                            placeholder="Ej: Estados Unidos"
                            value={doc.issuingCountry}
                            onChange={(e) =>
                              updateDocument(doc.id, { issuingCountry: e.target.value })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground">
                            Fecha de vencimiento
                          </label>
                          <Input
                            type="date"
                            value={doc.expiresAt}
                            onChange={(e) =>
                              updateDocument(doc.id, { expiresAt: e.target.value })
                            }
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-muted-foreground">
                          Detalle / Notas en texto
                        </label>
                        <Textarea
                          rows={2}
                          placeholder="Información adicional, número de póliza, enlace o observaciones..."
                          value={doc.notes}
                          onChange={(e) =>
                            updateDocument(doc.id, { notes: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "quotes" && (
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-foreground">
                Propuestas vinculadas ({profileData.quotes.length})
              </h2>
              <Link href={`/quotes?contactId=${profileData.contact.id}`}>
                <Button size="sm" variant="outline" className="gap-1.5 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  Crear propuesta
                </Button>
              </Link>
            </div>

            {profileData.quotes.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                Este cliente aún no tiene propuestas comerciales registradas.
              </p>
            ) : (
              <div className="space-y-2.5">
                {profileData.quotes.map((q) => (
                  <div
                    key={q.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-3.5"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-brand">
                          {q.quoteNumber}
                        </span>
                        <span className="text-sm font-bold text-foreground">
                          {q.destination}
                        </span>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                          {q.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {q.startDate || "Sin fecha"}
                          {q.endDate ? ` al ${q.endDate}` : ""}
                        </span>
                        <span>
                          {q.passengers} adultos
                          {q.childPassengers > 0 ? ` + ${q.childPassengers} niños` : ""}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-[10px] uppercase text-muted-foreground">
                          Inversión
                        </div>
                        <div className="text-sm font-extrabold text-foreground">
                          {formatCurrency(q.totals.finalTotal, q.currency)}
                        </div>
                      </div>
                      <Link href={`/quotes?contactId=${profileData.contact.id}`}>
                        <Button size="sm" variant="outline" className="text-xs">
                          Abrir en Cotizaciones
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "trips" && (
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h2 className="text-sm font-bold text-foreground">
              Historial de viajes y reservas ({profileData.trips.length})
            </h2>

            {profileData.trips.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                Este cliente aún no tiene viajes confirmados.
              </p>
            ) : (
              <div className="space-y-3">
                {profileData.trips.map((trip) => {
                  const paymentInfo = profileData.paymentsByQuoteId[trip.id] ?? {
                    totalPaid: 0,
                    count: 0,
                  };
                  const voucher = profileData.vouchersByQuoteId[trip.id];
                  const balance = Math.max(
                    0,
                    (trip.totals?.finalTotal ?? 0) - paymentInfo.totalPaid
                  );
                  return (
                    <div
                      key={trip.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Plane className="h-4 w-4 text-brand" />
                          <span className="font-mono text-xs font-bold text-brand">
                            {trip.bookingNumber || trip.quoteNumber}
                          </span>
                          <span className="text-sm font-bold text-foreground">
                            {trip.destination}
                          </span>
                          {voucher && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-success-tint border border-success-soft px-2 py-0.5 text-[10px] font-semibold text-success-text">
                              <Ticket className="h-3 w-3" />
                              {voucher.voucherNumber}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {trip.startDate || "Sin fecha"}
                            {trip.endDate ? ` al ${trip.endDate}` : ""}
                          </span>
                          <span>
                            Abonado: {formatCurrency(paymentInfo.totalPaid, trip.currency)}
                          </span>
                          {balance > 0 && (
                            <span className="font-semibold text-warning-text">
                              Saldo: {formatCurrency(balance, trip.currency)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link href={`/trips?id=${trip.id}`}>
                          <Button size="sm" variant="outline" className="text-xs">
                            Ver viaje
                          </Button>
                        </Link>
                        {voucher && (
                          <Link href={`/vouchers?quoteId=${trip.id}`}>
                            <Button size="sm" variant="ghost" className="text-xs">
                              Voucher
                            </Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
