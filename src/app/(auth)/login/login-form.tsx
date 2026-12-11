"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm({
  allowSignup = false,
  isFirstInstance = false,
}: {
  allowSignup?: boolean;
  isFirstInstance?: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error: err } = await signIn.email({ email, password });
    setLoading(false);
    if (err) {
      setError(
        err.status === 429
          ? "Demasiados intentos. Espera unos minutos."
          : "Correo o contraseña incorrectos."
      );
      return;
    }
    // A la raíz: redirige a onboarding o a la aplicación según corresponda.
    router.push("/");
    router.refresh();
  }

  return (
    <Card className="shadow-md">
      <CardHeader>
        <CardTitle>Iniciar sesión</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Correo</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Contraseña</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && (
            <p
              role="alert"
              className="rounded-sm border border-danger-soft bg-danger-tint px-3 py-2 text-xs font-medium text-danger-text"
            >
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Ingresando…" : "Iniciar sesión"}
          </Button>

          {allowSignup ? (
            <p className="text-center text-sm text-muted-foreground">
              {isFirstInstance ? (
                <>
                  ¿Primera vez aquí?{" "}
                  <Link href="/register" className="text-primary hover:underline font-medium">
                    Configurar cuenta inicial
                  </Link>
                </>
              ) : (
                <>
                  ¿Nueva agencia?{" "}
                  <Link href="/register" className="text-primary hover:underline font-medium">
                    Registra tu agencia aquí
                  </Link>
                </>
              )}
            </p>
          ) : (
            <p className="text-center text-xs text-muted-foreground">
              ¿No tienes cuenta? Solicita acceso al administrador de tu agencia.
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
