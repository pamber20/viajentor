import { describe, expect, it } from "vitest";
import { PERSONAS, PERSONA_LABELS } from "@/server/lab/personas";
import { buildJudgePrompt } from "@/server/ai/prompts";

describe("Laboratorio Viajentor 2.0", () => {
  it("define 6 escenarios propios de agencia de viajes sin restos de ferretería", () => {
    expect(PERSONAS).toHaveLength(6);
    const allScripts = PERSONAS.flatMap((p) => p.script).join(" ").toLowerCase();
    expect(allScripts).not.toMatch(/taladro|martillo|desarmador|clavos|lijadora|tiner|pintura/);
    expect(allScripts).toMatch(/paquetes|viaje|vuelo|abono|asesor|playa/);
  });

  it("conserva etiquetas para corridas históricas (legado) y actuales", () => {
    expect(PERSONA_LABELS.viajero_decidido).toBe("Viajero decidido a reservar");
    expect(PERSONA_LABELS.cotizador_familia).toBe("Familia cotizando adultos y niños");
    expect(PERSONA_LABELS.comprador_decidido).toContain("legado");
  });

  it("incluye el catálogo de paquetes turísticos vigentes en el prompt del juez", () => {
    const { system, user } = buildJudgePrompt({
      persona: "viajero_decidido",
      transcript: [
        { role: "cliente", text: "¿Cuánto vale Punta Cana?" },
        { role: "agente", text: "Punta Cana al atardecer cuesta $7.170.000 para 2 adultos." },
      ],
      kbText: "",
      behaviorText: "Asesor de viajes",
      packagesText: "- Punta Cana al atardecer: $7.170.000 COP (2 adultos)",
    });

    expect(system).toContain("CATÁLOGO DE PAQUETES TURÍSTICOS VIGENTES");
    expect(user).toContain("CATÁLOGO DE PAQUETES TURÍSTICOS VIGENTES:");
    expect(user).toContain("Punta Cana al atardecer");
  });
});
