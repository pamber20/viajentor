"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Mail,
  Send,
  Trash2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import type { OrganizationEmailSettingsPublic } from "@/server/email/settings";

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <div className="text-sm font-medium text-foreground">{label}</div>
        {description && (
          <div className="text-xs text-muted-foreground mt-0.5">{description}</div>
        )}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} label={label} />
    </div>
  );
}

export function EmailSettingsClient({
  initialSettings,
}: {
  initialSettings: OrganizationEmailSettingsPublic | null;
}) {
  const { toast } = useToast();

  const [settings, setSettings] = useState<OrganizationEmailSettingsPublic | null>(
    initialSettings
  );
  const [fromName, setFromName] = useState(initialSettings?.fromName ?? "");
  const [fromEmail, setFromEmail] = useState(initialSettings?.fromEmail ?? "");
  const [smtpHost, setSmtpHost] = useState(initialSettings?.smtpHost ?? "");
  const [smtpPort, setSmtpPort] = useState<number>(initialSettings?.smtpPort ?? 587);
  const [smtpSecure, setSmtpSecure] = useState<boolean>(
    initialSettings?.smtpSecure ?? false
  );
  const [smtpUser, setSmtpUser] = useState(initialSettings?.smtpUser ?? "");
  const [smtpPass, setSmtpPass] = useState("");
  const [enabled, setEnabled] = useState<boolean>(initialSettings?.enabled ?? true);
  const [sendOnBooking, setSendOnBooking] = useState<boolean>(
    initialSettings?.sendOnBooking ?? true
  );
  const [notifyOnEscalation, setNotifyOnEscalation] = useState<boolean>(
    initialSettings?.notifyOnEscalation ?? true
  );

  const [testRecipientEmail, setTestRecipientEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [testStatus, setTestStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(
    initialSettings?.verifiedAt
      ? { ok: true, message: "Conexión SMTP verificada correctamente ✓" }
      : null
  );

  const isConfigured = Boolean(settings?.hasPassword);
  const isActive = Boolean(settings && settings.enabled);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings/email", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromName,
          fromEmail,
          smtpHost,
          smtpPort: Number(smtpPort) || 587,
          smtpSecure,
          smtpUser,
          smtpPass,
          enabled,
          sendOnBooking,
          notifyOnEscalation,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error || data.message || "Error al guardar la configuración SMTP"
        );
      }
      setSettings(data.settings);
      setSmtpPass("");
      toast("Configuración de correo guardada correctamente", "success");
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Error al guardar configuración",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleTestSmtp() {
    setTesting(true);
    setTestStatus(null);
    try {
      const res = await fetch("/api/settings/email/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromName,
          fromEmail,
          smtpHost,
          smtpPort: Number(smtpPort) || 587,
          smtpSecure,
          smtpUser,
          smtpPass,
          enabled,
          sendOnBooking,
          notifyOnEscalation,
          testRecipientEmail: testRecipientEmail.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          data.error || data.message || "No se pudo verificar la conexión SMTP";
        setTestStatus({ ok: false, message: msg });
        toast(msg, "error");
        return;
      }
      const successMsg = data.sentTestEmail
        ? `Conexión SMTP verificada y correo de prueba enviado a ${testRecipientEmail.trim()} ✓`
        : "Conexión SMTP verificada correctamente ✓";
      setTestStatus({ ok: true, message: successMsg });
      toast(successMsg, "success");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Error al probar la conexión SMTP";
      setTestStatus({ ok: false, message: msg });
      toast(msg, "error");
    } finally {
      setTesting(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch("/api/settings/email", { method: "DELETE" });
      if (!res.ok) {
        throw new Error("No se pudo eliminar la configuración SMTP");
      }
      setSettings(null);
      setFromName("");
      setFromEmail("");
      setSmtpHost("");
      setSmtpPort(587);
      setSmtpSecure(false);
      setSmtpUser("");
      setSmtpPass("");
      setEnabled(true);
      setSendOnBooking(true);
      setTestStatus(null);
      toast("Configuración SMTP eliminada", "info");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Error al eliminar", "error");
    } finally {
      setDeleting(false);
      setDeleteDialogOpen(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-brand" />
            <h1 className="text-lg font-bold tracking-tight text-foreground">
              Correo electrónico de la organización (SMTP)
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Configura el servidor SMTP propio de esta organización para enviar cotizaciones, vouchers y confirmaciones de citas directamente desde tu correo corporativo.
          </p>
        </div>

        {isConfigured && (
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold border ${
              isActive
                ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                : "bg-muted text-muted-foreground border-border"
            }`}
          >
            {isActive ? "Activo" : "Inactivo"}
          </span>
        )}
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-6"
      >
        <div>
          <h2 className="text-base font-bold text-foreground">
            Servidor SMTP y remitente
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            La contraseña se almacena cifrada en reposo (AES-256-GCM) y nunca se vuelve a mostrar.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              Nombre del remitente *
            </label>
            <Input
              required
              placeholder="Ej: Viajentor Tours"
              value={fromName}
              onChange={(e) => setFromName(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              Correo remitente *
            </label>
            <Input
              type="email"
              required
              placeholder="reservas@tuagencia.com"
              value={fromEmail}
              onChange={(e) => setFromEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              Servidor SMTP (Host) *
            </label>
            <Input
              required
              placeholder="smtp.gmail.com"
              value={smtpHost}
              onChange={(e) => setSmtpHost(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              Puerto *
            </label>
            <Input
              type="number"
              required
              min={1}
              max={65535}
              value={smtpPort}
              onChange={(e) => setSmtpPort(Number(e.target.value) || 587)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              Usuario SMTP *
            </label>
            <Input
              required
              placeholder="reservas@tuagencia.com"
              value={smtpUser}
              onChange={(e) => setSmtpUser(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              {isConfigured
                ? "Contraseña / App Password (dejar vacío para conservar)"
                : "Contraseña / App Password *"}
            </label>
            <Input
              type="password"
              required={!isConfigured}
              placeholder={isConfigured ? "••••••••••••" : "Ingresa tu App Password"}
              value={smtpPass}
              onChange={(e) => setSmtpPass(e.target.value)}
              autoComplete="new-password"
            />
          </div>
        </div>

        <div className="rounded-xl border border-border/80 bg-muted/20 px-4 divide-y divide-border/60">
          <ToggleRow
            label="Usar SSL/TLS directo (puerto 465)"
            description="Desactívalo para STARTTLS estándar en puerto 587."
            checked={smtpSecure}
            onChange={(next) => {
              setSmtpSecure(next);
              if (next && smtpPort === 587) setSmtpPort(465);
              if (!next && smtpPort === 465) setSmtpPort(587);
            }}
          />
          <ToggleRow
            label="Activar envío de correos en esta organización"
            description="Habilita el envío de cotizaciones, vouchers y notificaciones por correo."
            checked={enabled}
            onChange={setEnabled}
          />
          <ToggleRow
            label="Enviar correo al agendar o reprogramar cita"
            description="Envía confirmación automática cuando el contacto tenga correo registrado."
            checked={sendOnBooking}
            onChange={setSendOnBooking}
          />
          <ToggleRow
            label="Notificar al correo de soporte al escalar a humano"
            description="Envía un aviso al Email secundario / soporte (Ajustes → Marca) cuando el agente de IA escala una conversación."
            checked={notifyOnEscalation}
            onChange={setNotifyOnEscalation}
          />
        </div>

        <div className="border-t border-border pt-5 space-y-3">
          <label className="text-xs font-semibold text-foreground block">
            Probar conexión (opcional: correo destino)
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <Input
              type="email"
              placeholder="tucorreo@ejemplo.com"
              value={testRecipientEmail}
              onChange={(e) => setTestRecipientEmail(e.target.value)}
              className="sm:max-w-xs"
            />
            <Button
              type="button"
              variant="outline"
              disabled={testing || !smtpHost.trim() || !smtpUser.trim()}
              onClick={() => void handleTestSmtp()}
              className="gap-2"
            >
              {testing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {testing ? "Probando..." : "Probar SMTP"}
            </Button>
          </div>

          {testStatus && (
            <div
              className={`flex items-center gap-2 text-xs font-medium ${
                testStatus.ok ? "text-emerald-600" : "text-danger-text"
              }`}
            >
              {testStatus.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{testStatus.message}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          {isConfigured ? (
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteDialogOpen(true)}
              className="gap-1.5 text-danger-text border-danger-soft hover:bg-danger-tint"
            >
              <Trash2 className="h-4 w-4" />
              Eliminar SMTP
            </Button>
          ) : (
            <div />
          )}

          <Button type="submit" disabled={saving} className="gap-2">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? "Guardando..." : "Guardar configuración"}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        isOpen={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={() => void handleDelete()}
        title="¿Eliminar configuración SMTP?"
        message="Se eliminarán las credenciales SMTP de esta organización y no se podrán enviar correos hasta configurar un nuevo servidor."
        confirmText="Eliminar SMTP"
        cancelText="Cancelar"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
