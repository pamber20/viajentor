"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Loader2, Mail, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function SendDocumentEmailModal({
  isOpen,
  title,
  subtitle,
  defaultEmail,
  defaultMessage,
  onClose,
  onSend,
}: {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  defaultEmail?: string | null;
  defaultMessage?: string;
  onClose: () => void;
  onSend: (params: { to: string; message: string }) => Promise<void>;
}) {
  const [to, setTo] = useState(defaultEmail ?? "");
  const [message, setMessage] = useState(defaultMessage ?? "");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTo(defaultEmail ?? "");
      setMessage(defaultMessage ?? "");
      setError(null);
    }
  }, [isOpen, defaultEmail, defaultMessage]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!to.trim()) {
      setError("Ingresa el correo del destinatario.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      await onSend({ to: to.trim(), message: message.trim() });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al enviar el correo");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-5 py-4 bg-muted/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
              <Mail className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground truncate">{title}</h3>
              {subtitle && (
                <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              Correo del cliente *
            </label>
            <Input
              type="email"
              required
              placeholder="cliente@ejemplo.com"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              Mensaje adicional (opcional)
            </label>
            <Textarea
              rows={3}
              placeholder="Escribe un saludo o nota personalizada para acompañar el PDF..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <p className="text-[11px] text-muted-foreground">
              Se adjuntará automáticamente el documento PDF oficial.
            </p>
          </div>

          {error && (
            <div className="rounded-lg border border-danger-soft bg-danger-tint px-3 py-2 text-xs text-danger-text space-y-1">
              <div>{error}</div>
              {error.includes("Ajustes → Correo") && (
                <Link
                  href="/settings/email"
                  className="inline-block font-semibold underline"
                >
                  Ir a Ajustes → Correo
                </Link>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sending}
              onClick={onClose}
            >
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={sending} className="gap-1.5">
              {sending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {sending ? "Generando PDF y enviando..." : "Enviar por correo"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
