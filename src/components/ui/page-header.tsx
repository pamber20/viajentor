import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface PageMetricItem {
  label: string;
  value: string | number;
  tone?: "default" | "success" | "warning" | "danger" | "brand";
}

const TONE_CLASS: Record<NonNullable<PageMetricItem["tone"]>, string> = {
  default: "text-foreground",
  success: "text-success-text",
  warning: "text-warning-text",
  danger: "text-danger-text",
  brand: "text-brand-ink",
};

/**
 * Cabecera estándar para todos los módulos operativos de Viajentor 2.0.
 * Garantiza una misma escala tipográfica, alineación a la izquierda,
 * subtítulo en una línea y métricas compactas en línea (sin filas de
 * tarjetas KPI repetitivas que restan espacio al contenido operativo).
 */
export function PageHeader({
  title,
  subtitle,
  badge,
  metrics,
  actions,
  className,
}: {
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  metrics?: PageMetricItem[];
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "border-b border-border bg-card px-4 py-3.5 sm:px-6",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[20px] font-bold leading-tight tracking-[-0.02em] text-foreground">
              {title}
            </h1>
            {badge}
          </div>
          {subtitle && (
            <p className="mt-0.5 text-[13px] text-text-3 leading-snug">
              {subtitle}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>

      {metrics && metrics.length > 0 && (
        <dl className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-border pt-2.5">
          {metrics.map((m) => (
            <div key={m.label} className="flex items-baseline gap-1.5">
              <dt className="text-xs text-text-3">{m.label}</dt>
              <dd
                className={cn(
                  "text-sm font-bold tabular-nums",
                  TONE_CLASS[m.tone ?? "default"]
                )}
              >
                {m.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </header>
  );
}
