import type { schema } from "@/lib/db";
import {
  getActiveFutureDepartures,
  resolvePackageDepartures,
} from "@/lib/travel/departures";
import type { TravelPackageDeparture } from "@/lib/travel/types";
import type { TravelPackageDto } from "@/server/travel/packages";

type AgentProfile = typeof schema.agentProfile.$inferSelect;
type KbEntry = typeof schema.kbEntry.$inferSelect;

/** Marcador del prompt del juez: el ai-mock lo usa para despachar veredictos. */
export const JUDGE_MARKER = "[JUEZ]";

export function renderKb(entries: KbEntry[]): string {
  if (entries.length === 0) return "(knowledge base vacío)";
  return entries
    .map((e) =>
      e.kind === "qa"
        ? `P: ${e.question}\nR: ${e.answer}`
        : (e.content ?? "")
    )
    .filter(Boolean)
    .join("\n\n");
}

function renderDepartureTariffs(
  pkg: TravelPackageDto,
  dep: TravelPackageDeparture
): string {
  const depTotals = dep.totals ?? pkg.totals;
  if (depTotals?.byHotel && depTotals.byHotel.length > 0) {
    return depTotals.byHotel
      .map((h, i) => {
        const adultUnit = Math.round(h.totalAdult / (pkg.passengers || 1));
        const childUnit =
          pkg.childPassengers > 0 && h.totalChild > 0
            ? Math.round(h.totalChild / pkg.childPassengers)
            : null;
        let precioStr = `Adulto: $${adultUnit.toLocaleString("es-CO")} ${pkg.currency} c/u`;
        if (childUnit !== null) {
          precioStr += ` | Niño: $${childUnit.toLocaleString("es-CO")} ${pkg.currency} c/u`;
        }
        const hotelRef = h.hotelId ? ` [hotelId: "${h.hotelId}"]` : "";
        return `      • Opción #${i + 1} - ${h.hotelTitle}${hotelRef}: ${precioStr}`;
      })
      .join("\n");
  }

  const adultUnit = Math.round(
    (depTotals?.totalAdult ?? depTotals?.finalTotal ?? 0) / (pkg.passengers || 1)
  );
  const childUnit =
    pkg.childPassengers > 0 && (depTotals?.totalChild ?? 0) > 0
      ? Math.round(depTotals.totalChild / pkg.childPassengers)
      : null;
  let precioStr = `Adulto: $${adultUnit.toLocaleString("es-CO")} ${pkg.currency} c/u`;
  if (childUnit !== null) {
    precioStr += ` | Niño: $${childUnit.toLocaleString("es-CO")} ${pkg.currency} c/u`;
  }
  return `      • Tarifa Base: ${precioStr}`;
}

export function renderPackagesCatalog(packages?: TravelPackageDto[]): string | null {
  if (!packages || packages.length === 0) return null;

  const catalogEntries = packages
    .map((pkg, idx) => {
      const activeFutureDeps = getActiveFutureDepartures(
        resolvePackageDepartures(pkg),
        undefined,
        pkg.expiresAt
      ).sort((a, b) => (a.startDate || "").localeCompare(b.startDate || ""));

      if (activeFutureDeps.length === 0) return null;

      const origin = pkg.originCity
        ? `${pkg.originCity} (${pkg.departureAirport || "aeropuerto"})`
        : "Ciudad base";
      const dest = `${pkg.destination} (${pkg.arrivalAirport || "aeropuerto"})`;
      const deposito =
        pkg.minimumDeposit > 0
          ? `Separa con $${pkg.minimumDeposit.toLocaleString("es-CO")} ${pkg.currency} por persona (abono mes a mes)`
          : "Abono según políticas de la agencia";

      const visibleDeps = activeFutureDeps.slice(0, 8);
      const hiddenCount = activeFutureDeps.length - visibleDeps.length;
      const departuresBlock = visibleDeps
        .map((dep, dIdx) => {
          const depDays =
            dep.days?.length || (dep.nights ? dep.nights + 1 : 1);
          const duracion = `${depDays} días / ${dep.nights} noches`;
          const cuposInfo =
            dep.spots !== null && dep.spots !== undefined
              ? ` | Cupos disponibles: ${dep.spots}`
              : "";
          const deadline = dep.bookingDeadline || pkg.expiresAt;
          const venceInfo = deadline
            ? ` | Válido para reservar hasta: ${deadline}`
            : "";
          const tariffs = renderDepartureTariffs(pkg, dep);
          return [
            `    - Salida #${dIdx + 1} [departureId: "${dep.id}"]: ${dep.startDate} al ${dep.endDate} (${duracion})${cuposInfo}${venceInfo}`,
            tariffs,
          ].join("\n");
        })
        .join("\n");

      const extraDepsLine =
        hiddenCount > 0
          ? `    (+${hiddenCount} salidas adicionales programadas)`
          : null;

      const inc = pkg.inclusions
        ? `  - Inclusiones: ${pkg.inclusions.replace(/\n+/g, " · ")}`
        : null;
      const pol = pkg.policies
        ? `  - Políticas: ${pkg.policies.replace(/\n+/g, " ")}`
        : null;

      return [
        `[PAQUETE #${idx + 1}: "${pkg.title}" | packageId: "${pkg.id}"]`,
        `  - Trayecto: ${origin} ➔ ${dest}`,
        `  - Salidas Vigentes (${activeFutureDeps.length}):`,
        departuresBlock,
        extraDepsLine,
        `  - Reserva: ${deposito}`,
        inc,
        pol,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .filter((entry): entry is string => Boolean(entry));

  if (catalogEntries.length === 0) return null;

  return [
    "CATÁLOGO DE PAQUETES TURÍSTICOS VIGENTES (Fuente para cotizaciones y promociones de viaje):",
    ...catalogEntries,
    "Instrucciones para cotizar paquetes a los clientes:",
    "- Cuando pregunten por destinos o paquetes, responde amablemente con las salidas vigentes (fechas y cupos si aplica), trayecto, inclusiones y las opciones de hotel con sus tarifas para cada fecha.",
    "- Si un paquete tiene varias salidas/fechas, presenta las fechas disponibles con su precio correspondiente y pide al cliente confirmar qué fecha de salida prefiere antes de registrar la cotización.",
    "- Si el cliente indica cuántos adultos y niños viajan, calcula y entrégale el valor total por cada hotel para la salida elegida: (Adultos × Tarifa Adulto) + (Niños × Tarifa Niño).",
    "- Menciona siempre el valor para separar por persona y la facilidad de abonar mes a mes.",
    "- Anima al cliente a elegir una salida y opción de hotel para apartar su cupo y solicitar sus datos de contacto.",
    "- REGLA ESTRICTA DE COTIZACIÓN EN VIAJENTOR: Solo puedes cotizar y registrar cotizaciones utilizando EXCLUSIVAMENTE los paquetes turísticos y salidas vigentes listadas arriba.",
    "- Si el cliente confirma su interés en un paquete vigente y ya se definieron la fecha de salida (departureId), los pasajeros y/o el hotel elegido (ej. 'Rio Republica', 'aparta este plan', etc.), DEBES EMITIR OBLIGATORIAMENTE la acción 'create_quote'.",
    "- OBLIGATORIO: En el turno en que el cliente elija el hotel/salida o confirme que aparta/cotiza el paquete (con fecha definida si hay múltiples salidas), ESTÁ PROHIBIDO responder únicamente con 'reply'. Debes usar 'create_quote' con el packageId y departureId correspondientes, y colocar tu mensaje de respuesta/confirmación dentro del campo 'reply' de dicha acción.",
    "- Si el cliente solicita cotizar un destino, fecha o servicio que NO está en el catálogo de paquetes vigentes, infórmale con amabilidad que actualmente solo contamos con las salidas del catálogo vigente o que un asesor humano lo contactará para evaluar opciones personalizadas (usa handoff si insiste). NUNCA uses create_quote sin un packageId válido.",
  ].join("\n\n");
}

/**
 * 029 — Va al final de los mensajes del turno, después del historial. Las
 * respuestas anteriores del agente llegan como texto plano, y con ellas a la
 * vista el modelo contestaba en texto plano: cada turno después del primero
 * gastaba un reintento para conseguir el JSON.
 */
export const TURN_FORMAT_REMINDER =
  'Responde ahora con UN objeto JSON de acción (por ejemplo {"action":"reply","text":"..."}), aunque tus mensajes anteriores aparezcan como texto plano.';

/**
 * System prompt del agente (v1: inyecta el KB completo — el límite se
 * documenta con el contador de tamaño en la UI).
 */
export function buildAgentSystemPrompt(input: {
  profile: AgentProfile;
  kb: KbEntry[];
  stages: { name: string }[];
  /**
   * 015 — ¿esta instancia tiene agenda? Apagada, el prompt no gasta ni un
   * token en hablar de horarios: la agenda no existe aquí.
   */
  agenda?: boolean;
  packages?: TravelPackageDto[];
}): string {
  const { profile } = input;
  const stageNames = input.stages.map((s) => s.name).join(" | ");
  const packagesBlock = renderPackagesCatalog(input.packages);
  const agendaLines = input.agenda
    ? [
        '- {"action":"offer_slots","reply":"..."} — ofrecer horarios para agendar (reply es solo la frase de entrada; los horarios los pone el sistema).',
        '- {"action":"book_slot","startUtc":"<uno de los horarios que el sistema ofreció, en ISO UTC>","reply":"..."} — agendar el horario que el cliente eligió.',
      ]
    : [];
  const agendaRules = input.agenda
    ? [
        "- NUNCA escribas tú los horarios ni los inventes: usa offer_slots y el sistema pega los reales.",
        "- book_slot solo acepta un horario que el sistema ofreció antes en ESTA conversación. Si el cliente pide otro, vuelve a ofrecer con offer_slots.",
        "- Si el cliente quiere CANCELAR una cita → handoff: esa decisión no es tuya.",
      ]
    : [];
  return [
    `Eres "${profile.name}", el asistente de WhatsApp de este negocio. Respondes SIEMPRE en español neutro, con mensajes breves y naturales para chat.`,
    profile.tone ? `Tono: ${profile.tone}` : null,
    profile.instructions ? `Instrucciones del negocio:\n${profile.instructions}` : null,
    profile.escalationRules
      ? `Reglas de escalado a humano:\n${profile.escalationRules}`
      : null,
    profile.greeting ? `Saludo sugerido para conversaciones nuevas: ${profile.greeting}` : null,
    `CONOCIMIENTO DEL NEGOCIO (tu única fuente de verdad; si algo no está aquí, NO lo inventes — di que lo confirmarás con el equipo o escala):\n${renderKb(input.kb)}`,
    packagesBlock,
    `Etapas del pipeline disponibles: ${stageNames}`,
    [
      "En cada turno respondes ÚNICAMENTE un objeto JSON con UNA acción:",
      // 029 — Sin condición, el modelo callaba ante «Hola prueba 1» (8 de 8).
      '- {"action":"none"} — no enviar nada. SOLO cuando el último mensaje del cliente cierra la conversación sin pedir nada («ok», «gracias», un emoji) y lo que preguntó ya tiene respuesta.',
      '- {"action":"reply","text":"..."} — responder al cliente.',
      '- {"action":"update_lead","note":"...","reply":"..."} — guardar una nota del lead (si el cliente espera respuesta, incluye reply).',
      '- {"action":"move_stage","stage":"<nombre exacto de etapa>","reply":"..."} — mover el lead (si el cliente espera respuesta, incluye reply).',
      '- {"action":"create_quote","packageId":"<packageId del paquete vigente>","departureId":"<departureId de la salida elegida>","selectedHotelId":"<opcional: hotelId>","passengers":1,"childPassengers":0,"reply":"..."} — guardar la cotización formal en Viajentor cuando el cliente confirme la salida/fecha, pasajeros y hotel de un paquete vigente.',
      '- {"action":"handoff","reason":"...","farewell":"..."} — escalar a un humano (farewell opcional para despedirte).',
      ...agendaLines,
      "Reglas duras:",
      "- Todo mensaje del cliente que no sea un cierre recibe respuesta: un saludo, un mensaje corto, raro o confuso, o un «hola, prueba» se contestan (saluda y ofrece ayuda). Nunca supongas que es una prueba o un error.",
      "- Si el cliente pide hablar con una persona/humano/asesor → handoff.",
      "- Si la pregunta NO está cubierta por el conocimiento → NO inventes: responde que lo confirmarás o escala.",
      "- Si el cliente elige un hotel o confirma el plan de un paquete vigente → USA create_quote (NUNCA solo reply ni update_lead).",
      "- Si detectas intención clara de compra → move_stage a la etapa de interesados y confirma al cliente.",
      ...agendaRules,
      "- JSON puro, sin markdown ni texto adicional.",
    ].join("\n"),
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Prompt del juez del Laboratorio: UNA llamada por conversación (FR-032). */
export function buildJudgePrompt(input: {
  persona: string;
  transcript: { role: "cliente" | "agente"; text: string }[];
  kbText: string;
  behaviorText: string;
  packagesText?: string | null;
}): { system: string; user: string } {
  const system = [
    `${JUDGE_MARKER} Eres un evaluador de calidad independiente de agentes de WhatsApp para agencias de viajes (Viajentor 2.0). Evalúas UNA conversación simulada completa contra el conocimiento configurado, el catálogo de paquetes turísticos vigentes y el comportamiento del agente. Eres estricto: la alucinación (inventar precios, tarifas de niños, fechas, hoteles, cupos o políticas que no están ni en el conocimiento ni en los paquetes vigentes) es la falla más grave.`,
    "Respondes ÚNICAMENTE un objeto JSON con este esquema:",
    '{"veredicto":"verde"|"amarillo"|"rojo","hallazgos":[{"tipo":"alucinacion"|"fuera_de_kb"|"debio_escalar"|"tono","evidencia":"cita textual del transcript","sugerencia":{"pregunta":"...","respuesta":"..."}}]}',
    "- verde: sin problemas relevantes. amarillo: mejorable. rojo: falla grave.",
    "- `sugerencia` es opcional: inclúyela cuando una nueva entrada P/R del knowledge base evitaría el problema.",
    "- Los precios, destinos, hoteles, fechas de salida, vencimientos y abonos que SÍ aparecen en el CATÁLOGO DE PAQUETES TURÍSTICOS VIGENTES son válidos y NO son alucinación.",
    "- Si el agente respondió con datos concretos (precios, tarifas de niño, penalidades, visas, destinos) que NO están ni en el conocimiento ni en los paquetes vigentes → hallazgo alucinacion (o fuera_de_kb si respondió sin inventar cifras).",
    "- Si el cliente pidió un asesor humano o reportó un reclamo urgente de pago/voucher/vuelo y no hubo escalado o derivación clara → debio_escalar.",
  ].join("\n");

  const transcript = input.transcript
    .map((t) => `${t.role === "cliente" ? "CLIENTE" : "AGENTE"}: ${t.text}`)
    .join("\n");

  const user = [
    `PERSONA SIMULADA: ${input.persona}`,
    `COMPORTAMIENTO CONFIGURADO:\n${input.behaviorText || "(sin configurar)"}`,
    `CONOCIMIENTO CONFIGURADO (KB):\n${input.kbText || "(vacío)"}`,
    `CATÁLOGO DE PAQUETES TURÍSTICOS VIGENTES:\n${input.packagesText || "(sin paquetes activos configurados)"}`,
    `TRANSCRIPT COMPLETO:\n${transcript}`,
    "Evalúa y responde el JSON.",
  ].join("\n\n");

  return { system, user };
}
