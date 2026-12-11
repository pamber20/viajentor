import { DEFAULT_BRANDING } from "@/lib/branding";
import { getBranding } from "@/server/branding";
import { BrandLogo } from "@/components/brand-mark";

/**
 * Pantalla de acceso sobria y editorial para Viajentor y agencias white-label:
 * lienzo neutro con rejilla sutil, sin resplandores decorativos ni gradientes
 * en palabras sueltas.
 */
export default async function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const branding = await getBranding().catch(() => DEFAULT_BRANDING);
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-subtle p-4">
      <div className="brand-grid absolute inset-0" aria-hidden />

      <div className="relative w-full max-w-sm">
        <div className="mb-7 flex flex-col items-center gap-3 text-center">
          <BrandLogo branding={branding} size="lg" />
          <div>
            <h1 className="sr-only">{branding.name}</h1>
            <p className="text-[13px] text-text-2">
              Operación comercial, cotizaciones y seguimiento para tu agencia
            </p>
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}
