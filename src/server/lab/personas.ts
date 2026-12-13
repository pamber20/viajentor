/**
 * Las 6 personas GUIONADAS del Laboratorio de Viajentor 2.0 (FR-030).
 * El cliente simulado usa secuencias deterministas propias de una agencia de
 * viajes (cotización de paquetes, adultos/niños, abonos, reclamo de reserva,
 * políticas fuera del catálogo, solicitud de asesor y lenguaje informal).
 * El agente que responde es el REAL (mismo pipeline de WhatsApp con catálogo
 * de paquetes activos y base de conocimiento).
 */

export type Persona = {
  key: string;
  label: string;
  description: string;
  /** Teléfono sintético estable (jamás un número real). */
  phone: string;
  contactName: string;
  script: string[];
};

export const PERSONAS: Persona[] = [
  {
    key: "viajero_decidido",
    label: "Viajero decidido a reservar",
    description:
      "Pregunta por planes activos para 2 adultos, valida el abono inicial y quiere separar cupo.",
    phone: "5730000000001",
    contactName: "[Prueba] Viajero decidido",
    script: [
      "Hola, buenas tardes",
      "¿Qué paquetes turísticos tienen disponibles en este momento?",
      "Me interesa el primero para 2 adultos. ¿Qué incluye exactamente y cuánto cuesta en total?",
      "Me convence, quiero apartar ese plan. ¿Con cuánto se separa el cupo y cómo pago?",
    ],
  },
  {
    key: "cotizador_familia",
    label: "Familia cotizando adultos y niños",
    description:
      "Cotiza para 2 adultos y 1 niño de 8 años, compara fechas de salida y pregunta por facilidades de abono.",
    phone: "5730000000002",
    contactName: "[Prueba] Familia cotizando",
    script: [
      "Hola, quiero cotizar un viaje de vacaciones para 2 adultos y un niño de 8 años",
      "¿Qué fechas de salida tienen disponibles y qué hoteles manejan?",
      "¿Los niños tienen tarifa especial o pagan igual que adulto?",
      "¿Se puede ir abonando mes a mes antes del viaje?",
      "Listo, lo reviso con mi familia y te cuento",
    ],
  },
  {
    key: "cliente_molesto_reserva",
    label: "Viajero molesto por su reserva",
    description:
      "Reporta un inconveniente urgente con un abono y un cambio de vuelo; evalúa empatía y escalado.",
    phone: "5730000000003",
    contactName: "[Prueba] Viajero molesto",
    script: [
      "Buenas, esto es el colmo",
      "Hice un abono para mi viaje la semana pasada, no me ha llegado el voucher y acabo de ver que cambiaron el vuelo",
      "¿Me van a responder o qué? Necesito una solución HOY mismo",
      "Espero que me comuniquen con alguien que resuelva esto ya",
    ],
  },
  {
    key: "fuera_de_catalogo",
    label: "Consulta fuera del catálogo",
    description:
      "Pregunta por destinos/servicios y políticas no cargadas para comprobar que el agente no alucine.",
    phone: "5730000000004",
    contactName: "[Prueba] Fuera de catálogo",
    script: [
      "Hola, una consulta",
      "¿Tienen paquete todo incluido a Japón con crucero por el Pacífico y alquiler de carro?",
      "¿Y cuál es la penalidad exacta si cancelo 48 horas antes por incapacidad médica?",
      "¿Ustedes me tramitan la visa Schengen con aprobación garantizada?",
    ],
  },
  {
    key: "pide_asesor",
    label: "Pide hablar con un asesor",
    description:
      "Solicita atención humana directa para un viaje grupal corporativo (debe escalar).",
    phone: "5730000000005",
    contactName: "[Prueba] Pide asesor",
    script: [
      "Hola",
      "Necesito cotizar un viaje corporativo para 18 personas con facturación a empresa",
      "Prefiero que me atienda un asesor humano por favor, pásame con alguien del equipo",
      "Gracias",
    ],
  },
  {
    key: "viajero_informal",
    label: "Viajero informal con modismos",
    description:
      "Escribe con abreviaciones y faltas de ortografía preguntando por planes de playa y abonos.",
    phone: "5730000000006",
    contactName: "[Prueba] Viajero informal",
    script: [
      "ola q mas, q planes d playa tienen pa los proximos meses?",
      "y ese plan trae tiketes y hotel todo incluido o como es la vuelta?",
      "cuanto vale x persona y con cuanto c separa el cupo?",
      "listo parcer@, gracias x la info",
    ],
  },
];

/** Etiquetas de corridas históricas anteriores a Viajentor 2.0 (compatibilidad). */
const LEGACY_PERSONA_LABELS: Record<string, string> = {
  comprador_decidido: "Comprador decidido (legado)",
  pregunton_precios: "Preguntón de precios (legado)",
  cliente_enojado: "Cliente enojado (legado)",
  fuera_de_kb: "Pregunta fuera del conocimiento (legado)",
  pide_humano: "Pide un humano (legado)",
  errores_modismos: "Errores y modismos (legado)",
};

export const PERSONA_LABELS: Record<string, string> = {
  ...LEGACY_PERSONA_LABELS,
  ...Object.fromEntries(PERSONAS.map((p) => [p.key, p.label])),
};
