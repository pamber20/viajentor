import {
  diffIsoDays,
  resolvePackageDepartures,
  shiftIsoDate,
} from "@/lib/travel/departures";
import type {
  TravelCurrency,
  TravelDay,
  TravelItineraryItem,
  TravelPackageDeparture,
} from "@/lib/travel/types";
import type { TravelPackageDto } from "@/server/travel/packages";

export interface PackageImportPayload {
  title: string;
  description?: string | null;
  destination: string;
  originCity?: string | null;
  departureAirport?: string | null;
  arrivalAirport?: string | null;
  flightType?: "round-trip" | "one-way" | null;
  startDate: string;
  endDate: string;
  nights: number;
  passengers: number;
  childPassengers: number;
  currency: TravelCurrency;
  exchangeRate: number;
  markupPercentage: number;
  taxes: number;
  agencyCommission: number;
  minimumDeposit: number;
  administrativeFee: number;
  medicalAssistance: number;
  profitability: number;
  freelanceCommission: number;
  selectedHotelId?: string | null;
  days: TravelDay[];
  amortizationSchedule?: unknown[] | null;
  departures?: TravelPackageDeparture[] | null;
  expiresAt?: string | null;
  inclusions?: string | null;
  exclusions?: string | null;
  policies?: string | null;
  /** Siempre "draft" por defecto al importar para revisión previa antes de activar. */
  status: "draft";
}

export interface ParsedPackageImportRow {
  rowId: string;
  source: "csv" | "json";
  title: string;
  destination: string;
  originCity: string | null;
  startDate: string;
  endDate: string;
  bookingDeadline: string;
  departuresCount: number;
  currency: TravelCurrency;
  isValid: boolean;
  error?: string;
  payload?: PackageImportPayload;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function calculateNightsBetween(startDate: string, endDate: string): number {
  return Math.max(0, diffIsoDays(startDate, endDate));
}

function defaultBookingDeadlineForDeparture(startDate: string): string {
  return shiftIsoDate(startDate, -7) || startDate;
}

function isIsoDate(val: string | undefined | null): val is string {
  return Boolean(val && ISO_DATE_RE.test(val.trim()));
}

function parseNumber(raw: unknown, fallback = 0): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw !== "string") return fallback;
  const cleaned = raw.trim().replace(/[^\d.,-]/g, "");
  if (!cleaned) return fallback;
  // Soporta formato colombiano "2.500.000" o decimal "2500.50"
  const dotCount = (cleaned.match(/\./g) ?? []).length;
  const commaCount = (cleaned.match(/,/g) ?? []).length;
  let normalized = cleaned;
  if (dotCount > 1 && commaCount === 0) {
    normalized = cleaned.replace(/\./g, "");
  } else if (commaCount === 1 && dotCount === 0) {
    normalized = cleaned.replace(",", ".");
  } else if (dotCount >= 1 && commaCount === 1) {
    // 2.500.000,50 -> 2500000.50
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (dotCount === 1 && /^\d+\.\d{3}$/.test(cleaned)) {
    // 500.000 -> 500000
    normalized = cleaned.replace(".", "");
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : fallback;
}

function normalizeCurrency(raw: unknown): TravelCurrency {
  const val = String(raw ?? "COP").trim().toUpperCase();
  if (val === "USD" || val === "EUR" || val === "COP") return val;
  return "COP";
}

function normalizeHeaderKey(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

function detectDelimiter(headerLine: string): string {
  const counts = [
    { d: ";", n: (headerLine.match(/;/g) ?? []).length },
    { d: "\t", n: (headerLine.match(/\t/g) ?? []).length },
    { d: ",", n: (headerLine.match(/,/g) ?? []).length },
  ];
  counts.sort((a, b) => b.n - a.n);
  return counts[0] && counts[0].n > 0 ? counts[0].d : ",";
}

function buildDaysFromCsvRow(input: {
  startDate: string;
  nights: number;
  destination: string;
  originCity: string | null;
  hotelName: string;
  hotelPrice: number;
  flightPrice: number;
  transferPrice: number;
  activityName: string;
  activityPrice: number;
  markupPercentage: number;
  rowIndex: number;
}): { days: TravelDay[]; selectedHotelId: string | null } {
  const totalDays = Math.max(1, input.nights + 1);
  const days: TravelDay[] = [];
  let selectedHotelId: string | null = null;
  const calcTotal = (net: number) => Math.round(net * (1 + input.markupPercentage / 100));

  for (let i = 0; i < totalDays; i++) {
    const dayNumber = i + 1;
    const items: TravelItineraryItem[] = [];

    if (i === 0) {
      if (input.flightPrice > 0) {
        items.push({
          id: `imp-flt-${input.rowIndex}`,
          type: "Flight",
          title: input.originCity
            ? `Vuelos ${input.originCity} - ${input.destination} ida y regreso`
            : `Vuelos a ${input.destination} ida y regreso`,
          description: "Tiquetes aéreos según disponibilidad del paquete",
          netPrice: input.flightPrice,
          markup: input.markupPercentage,
          totalPrice: calcTotal(input.flightPrice),
          pricePerPerson: true,
          netPriceAdult: input.flightPrice,
          markupAdult: input.markupPercentage,
        });
      }
      if (input.hotelName || input.hotelPrice > 0) {
        const hotelId = `imp-htl-${input.rowIndex}`;
        selectedHotelId = hotelId;
        const net = Math.max(0, input.hotelPrice);
        items.push({
          id: hotelId,
          type: "Hotel",
          title: input.hotelName || `Alojamiento en ${input.destination}`,
          description: `${input.nights} noche(s) de alojamiento`,
          netPrice: net,
          markup: input.markupPercentage,
          totalPrice: calcTotal(net),
          pricePerPerson: true,
          netPriceAdult: net,
          markupAdult: input.markupPercentage,
        });
      }
      if (input.transferPrice > 0) {
        items.push({
          id: `imp-trf-${input.rowIndex}`,
          type: "Transfer",
          title: "Traslados aeropuerto - hotel - aeropuerto",
          description: "Traslados compartidos en destino",
          netPrice: input.transferPrice,
          markup: input.markupPercentage,
          totalPrice: calcTotal(input.transferPrice),
          pricePerPerson: true,
          netPriceAdult: input.transferPrice,
          markupAdult: input.markupPercentage,
        });
      }
    }

    const activityDayIdx = totalDays > 1 ? 1 : 0;
    if (i === activityDayIdx && (input.activityName || input.activityPrice > 0)) {
      const net = Math.max(0, input.activityPrice);
      items.push({
        id: `imp-act-${input.rowIndex}`,
        type: "Activity",
        title: input.activityName || `Tour en ${input.destination}`,
        description: `Actividad incluida en ${input.destination}`,
        netPrice: net,
        markup: input.markupPercentage,
        totalPrice: calcTotal(net),
        pricePerPerson: true,
        netPriceAdult: net,
        markupAdult: input.markupPercentage,
      });
    }

    days.push({
      id: `imp-day-${input.rowIndex}-${dayNumber}`,
      dayNumber,
      items,
    });
  }

  return { days, selectedHotelId };
}

/**
 * Parsea un CSV de paquetes turísticos y los prepara en estado "draft" por defecto.
 */
export function parsePackagesCsv(rawContent: string): ParsedPackageImportRow[] {
  const content = rawContent.replace(/^\uFEFF/, "").trim();
  if (!content) return [];

  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2 || !lines[0]) return [];

  const delimiter = detectDelimiter(lines[0]);
  const headers = parseCsvLine(lines[0], delimiter).map(normalizeHeaderKey);

  const getField = (cols: string[], aliases: string[]): string => {
    for (const alias of aliases) {
      const idx = headers.indexOf(alias);
      if (idx >= 0 && cols[idx] !== undefined) {
        return cols[idx]!.trim();
      }
    }
    return "";
  };

  const rows: ParsedPackageImportRow[] = [];

  for (let r = 1; r < lines.length; r++) {
    const cols = parseCsvLine(lines[r]!, delimiter);
    if (cols.every((c) => !c)) continue;

    const title = getField(cols, ["titulo", "title", "nombre", "paquete"]);
    const destination = getField(cols, ["destino", "destination", "ciudad_destino"]);
    const originCity =
      getField(cols, ["origen", "origin", "origin_city", "ciudad_origen"]) || null;
    const startDate = getField(cols, ["fecha_salida", "start_date", "salida", "inicio"]);
    const endDate = getField(cols, ["fecha_regreso", "end_date", "regreso", "fin"]);
    const rawDeadline = getField(cols, [
      "fecha_vencimiento",
      "vencimiento",
      "booking_deadline",
      "expires_at",
    ]);
    const currency = normalizeCurrency(getField(cols, ["moneda", "currency"]));

    const errors: string[] = [];
    if (title.length < 2) errors.push("Falta título");
    if (destination.length < 2) errors.push("Falta destino");
    if (!isIsoDate(startDate)) errors.push("fecha_salida inválida (YYYY-MM-DD)");
    if (!isIsoDate(endDate)) errors.push("fecha_regreso inválida (YYYY-MM-DD)");
    if (isIsoDate(startDate) && isIsoDate(endDate) && endDate < startDate) {
      errors.push("fecha_regreso anterior a fecha_salida");
    }
    if (rawDeadline && !isIsoDate(rawDeadline)) {
      errors.push("fecha_vencimiento inválida (YYYY-MM-DD)");
    }

    const bookingDeadline = isIsoDate(rawDeadline)
      ? rawDeadline
      : isIsoDate(startDate)
        ? defaultBookingDeadlineForDeparture(startDate)
        : "";

    if (errors.length > 0) {
      rows.push({
        rowId: `csv-${r}`,
        source: "csv",
        title: title || `Fila ${r + 1}`,
        destination: destination || "—",
        originCity,
        startDate: startDate || "—",
        endDate: endDate || "—",
        bookingDeadline: bookingDeadline || "—",
        departuresCount: 1,
        currency,
        isValid: false,
        error: errors.join(" · "),
      });
      continue;
    }

    const rawNights = getField(cols, ["noches", "nights"]);
    const nights = rawNights
      ? Math.max(0, Math.floor(parseNumber(rawNights, 0)))
      : calculateNightsBetween(startDate, endDate);
    const passengers = Math.max(
      1,
      Math.floor(parseNumber(getField(cols, ["adultos", "pasajeros", "passengers"]), 1))
    );
    const childPassengers = Math.max(
      0,
      Math.floor(parseNumber(getField(cols, ["ninos", "children", "child_passengers"]), 0))
    );
    const flightPrice = Math.max(
      0,
      parseNumber(getField(cols, ["precio_vuelo", "vuelo", "flight_price"]), 0)
    );
    const hotelName = getField(cols, ["hotel", "nombre_hotel", "hotel_name"]);
    const hotelPrice = Math.max(
      0,
      parseNumber(getField(cols, ["precio_hotel", "hotel_price", "alojamiento"]), 0)
    );
    const transferPrice = Math.max(
      0,
      parseNumber(getField(cols, ["precio_traslados", "traslados", "transfer_price"]), 0)
    );
    const activityName = getField(cols, ["actividad", "tour", "activity_name"]);
    const activityPrice = Math.max(
      0,
      parseNumber(getField(cols, ["precio_actividad", "activity_price"]), 0)
    );
    const medicalAssistance = Math.max(
      0,
      parseNumber(getField(cols, ["asistencia_medica", "asistencia", "medical_assistance"]), 0)
    );
    const minimumDeposit = Math.max(
      0,
      parseNumber(getField(cols, ["abono_minimo", "deposito", "minimum_deposit"]), 0)
    );
    const markupPercentage = Math.max(
      0,
      parseNumber(getField(cols, ["margen", "markup", "markup_percentage"]), 15)
    );
    const rawSpots = getField(cols, ["cupos", "spots"]);
    const spots = rawSpots ? Math.max(0, Math.floor(parseNumber(rawSpots, 0))) : null;

    const { days, selectedHotelId } = buildDaysFromCsvRow({
      startDate,
      nights,
      destination,
      originCity,
      hotelName,
      hotelPrice,
      flightPrice,
      transferPrice,
      activityName,
      activityPrice,
      markupPercentage,
      rowIndex: r,
    });

    const departure: TravelPackageDeparture = {
      id: `dep-imp-${r}-1`,
      startDate,
      endDate,
      nights,
      days,
      selectedHotelId,
      amortizationSchedule: [],
      spots,
      bookingDeadline,
      status: "active",
    };

    const payload: PackageImportPayload = {
      title,
      description: getField(cols, ["descripcion", "description"]) || null,
      destination,
      originCity,
      departureAirport: null,
      arrivalAirport: null,
      flightType: "round-trip",
      startDate,
      endDate,
      nights,
      passengers,
      childPassengers,
      currency,
      exchangeRate: 1,
      markupPercentage,
      taxes: 0,
      agencyCommission: 0,
      minimumDeposit,
      administrativeFee: 0,
      medicalAssistance,
      profitability: 75,
      freelanceCommission: 10,
      selectedHotelId,
      days,
      amortizationSchedule: [],
      departures: [departure],
      expiresAt: bookingDeadline,
      inclusions: getField(cols, ["incluye", "inclusions"]) || null,
      exclusions: getField(cols, ["no_incluye", "exclusions"]) || null,
      policies: getField(cols, ["politicas", "policies"]) || null,
      status: "draft",
    };

    rows.push({
      rowId: `csv-${r}`,
      source: "csv",
      title,
      destination,
      originCity,
      startDate,
      endDate,
      bookingDeadline,
      departuresCount: 1,
      currency,
      isValid: true,
      payload,
    });
  }

  return rows;
}

/**
 * Parsea un JSON exportado desde Viajentor (o arreglo de paquetes) y los normaliza en "draft".
 */
export function parsePackagesJson(rawContent: string): ParsedPackageImportRow[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    throw new Error("El archivo JSON no tiene un formato válido.");
  }

  let items: unknown[] = [];
  if (Array.isArray(parsed)) {
    items = parsed;
  } else if (
    typeof parsed === "object" &&
    parsed !== null &&
    Array.isArray((parsed as { packages?: unknown }).packages)
  ) {
    items = (parsed as { packages: unknown[] }).packages;
  } else if (typeof parsed === "object" && parsed !== null) {
    items = [parsed];
  }

  return items.map((raw, idx) => {
    const obj = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
      string,
      unknown
    >;
    const title = typeof obj.title === "string" ? obj.title.trim() : "";
    const destination =
      typeof obj.destination === "string" ? obj.destination.trim() : "";
    const originCity =
      typeof obj.originCity === "string" && obj.originCity.trim()
        ? obj.originCity.trim()
        : null;
    const startDate = typeof obj.startDate === "string" ? obj.startDate.trim() : "";
    const endDate = typeof obj.endDate === "string" ? obj.endDate.trim() : "";
    const currency = normalizeCurrency(obj.currency);

    const errors: string[] = [];
    if (title.length < 2) errors.push("Falta título");
    if (destination.length < 2) errors.push("Falta destino");
    if (!isIsoDate(startDate)) errors.push("startDate inválida");
    if (!isIsoDate(endDate)) errors.push("endDate inválida");

    const rawDays = Array.isArray(obj.days) ? (obj.days as TravelDay[]) : [];
    const nights =
      typeof obj.nights === "number" && Number.isFinite(obj.nights)
        ? Math.max(0, Math.floor(obj.nights))
        : isIsoDate(startDate) && isIsoDate(endDate)
          ? calculateNightsBetween(startDate, endDate)
          : 0;

    const fallbackDays: TravelDay[] =
      rawDays.length > 0
        ? rawDays
        : [
            {
              id: `imp-json-day-${idx}-1`,
              dayNumber: 1,
              items: [],
            },
          ];

    const rawExpiresAt =
      typeof obj.expiresAt === "string" && isIsoDate(obj.expiresAt)
        ? obj.expiresAt.trim()
        : isIsoDate(startDate)
          ? defaultBookingDeadlineForDeparture(startDate)
          : "";

    const rawDepartures = Array.isArray(obj.departures)
      ? (obj.departures as TravelPackageDeparture[])
      : null;

    const resolvedDepartures =
      errors.length === 0
        ? resolvePackageDepartures({
            startDate,
            endDate,
            nights,
            days: fallbackDays,
            selectedHotelId:
              typeof obj.selectedHotelId === "string" ? obj.selectedHotelId : null,
            amortizationSchedule: Array.isArray(obj.amortizationSchedule)
              ? (obj.amortizationSchedule as never[])
              : [],
            departures: rawDepartures,
          }).map((dep, depIdx) => ({
            ...dep,
            id: dep.id || `dep-json-${idx}-${depIdx + 1}`,
            bookingDeadline: isIsoDate(dep.bookingDeadline)
              ? dep.bookingDeadline
              : defaultBookingDeadlineForDeparture(dep.startDate),
          }))
        : [];

    const firstDeadline = resolvedDepartures[0]?.bookingDeadline || rawExpiresAt || "—";

    if (errors.length > 0) {
      return {
        rowId: `json-${idx}`,
        source: "json",
        title: title || `Paquete #${idx + 1}`,
        destination: destination || "—",
        originCity,
        startDate: startDate || "—",
        endDate: endDate || "—",
        bookingDeadline: firstDeadline,
        departuresCount: rawDepartures?.length ?? 1,
        currency,
        isValid: false,
        error: errors.join(" · "),
      };
    }

    const payload: PackageImportPayload = {
      title,
      description: typeof obj.description === "string" ? obj.description : null,
      destination,
      originCity,
      departureAirport:
        typeof obj.departureAirport === "string" ? obj.departureAirport : null,
      arrivalAirport:
        typeof obj.arrivalAirport === "string" ? obj.arrivalAirport : null,
      flightType:
        obj.flightType === "one-way" || obj.flightType === "round-trip"
          ? obj.flightType
          : "round-trip",
      startDate: resolvedDepartures[0]?.startDate ?? startDate,
      endDate: resolvedDepartures[0]?.endDate ?? endDate,
      nights: resolvedDepartures[0]?.nights ?? nights,
      passengers: Math.max(1, Math.floor(parseNumber(obj.passengers, 1))),
      childPassengers: Math.max(0, Math.floor(parseNumber(obj.childPassengers, 0))),
      currency,
      exchangeRate: Math.max(0.0001, parseNumber(obj.exchangeRate, 1)),
      markupPercentage: Math.max(0, parseNumber(obj.markupPercentage, 15)),
      taxes: Math.max(0, parseNumber(obj.taxes, 0)),
      agencyCommission: Math.max(0, parseNumber(obj.agencyCommission, 0)),
      minimumDeposit: Math.max(0, parseNumber(obj.minimumDeposit, 0)),
      administrativeFee: Math.max(0, parseNumber(obj.administrativeFee, 0)),
      medicalAssistance: Math.max(0, parseNumber(obj.medicalAssistance, 0)),
      profitability: Math.max(0, parseNumber(obj.profitability, 75)),
      freelanceCommission: Math.max(0, parseNumber(obj.freelanceCommission, 10)),
      selectedHotelId:
        typeof obj.selectedHotelId === "string" ? obj.selectedHotelId : null,
      days: resolvedDepartures[0]?.days ?? fallbackDays,
      amortizationSchedule: Array.isArray(obj.amortizationSchedule)
        ? obj.amortizationSchedule
        : [],
      departures: resolvedDepartures,
      expiresAt: firstDeadline !== "—" ? firstDeadline : null,
      inclusions: typeof obj.inclusions === "string" ? obj.inclusions : null,
      exclusions: typeof obj.exclusions === "string" ? obj.exclusions : null,
      policies: typeof obj.policies === "string" ? obj.policies : null,
      status: "draft",
    };

    return {
      rowId: `json-${idx}`,
      source: "json",
      title,
      destination,
      originCity,
      startDate: payload.startDate,
      endDate: payload.endDate,
      bookingDeadline: firstDeadline,
      departuresCount: resolvedDepartures.length || 1,
      currency,
      isValid: true,
      payload,
    };
  });
}

/** Genera la plantilla CSV descargable con 2 ejemplos realistas para onboarding rápido. */
export function buildPackagesCsvTemplate(): string {
  const headers = [
    "titulo",
    "destino",
    "origen",
    "fecha_salida",
    "fecha_regreso",
    "fecha_vencimiento",
    "noches",
    "moneda",
    "adultos",
    "ninos",
    "precio_vuelo",
    "hotel",
    "precio_hotel",
    "precio_traslados",
    "actividad",
    "precio_actividad",
    "asistencia_medica",
    "abono_minimo",
    "margen",
    "cupos",
    "descripcion",
    "incluye",
    "no_incluye",
  ];

  const examples = [
    [
      "Cartagena Encanto Caribeño",
      "Cartagena",
      "Medellín",
      "2027-05-10",
      "2027-05-14",
      "2027-05-03",
      "4",
      "COP",
      "1",
      "0",
      "480000",
      "Hotel Caribe Cartagena",
      "920000",
      "90000",
      "Tour Islas del Rosario",
      "180000",
      "45000",
      "300000",
      "15",
      "20",
      "Escapada al Caribe con vuelos, hotel y tour a las islas",
      "Vuelos ida y regreso, 4 noches de alojamiento, traslados y asistencia médica",
      "Gastos personales y propinas",
    ],
    [
      "Punta Cana Todo Incluido",
      "Punta Cana",
      "Bogotá",
      "2027-06-15",
      "2027-06-19",
      "2027-06-05",
      "4",
      "COP",
      "1",
      "0",
      "1450000",
      "Riu Republica Resort",
      "1850000",
      "160000",
      "Excursión Isla Saona",
      "290000",
      "85000",
      "500000",
      "15",
      "16",
      "Resort Todo Incluido 24 horas en playa Bávaro",
      "Vuelos, Resort Todo Incluido 24h, traslados y seguro médico",
      "Tarjeta de turismo si aplica y gastos no especificados",
    ],
  ];

  const escapeCsv = (val: string) =>
    val.includes(",") || val.includes('"') || val.includes("\n")
      ? `"${val.replace(/"/g, '""')}"`
      : val;

  return [
    headers.join(","),
    ...examples.map((row) => row.map(escapeCsv).join(",")),
  ].join("\n");
}

/** Genera el JSON portable para clonar paquetes entre agencias (al importar entran en borrador). */
export function buildPackagesExportJson(packages: TravelPackageDto[]): string {
  const portable = packages.map((p) => ({
    title: p.title,
    description: p.description,
    destination: p.destination,
    originCity: p.originCity,
    departureAirport: p.departureAirport,
    arrivalAirport: p.arrivalAirport,
    flightType: p.flightType,
    startDate: p.startDate,
    endDate: p.endDate,
    nights: p.nights,
    passengers: p.passengers,
    childPassengers: p.childPassengers,
    currency: p.currency,
    exchangeRate: p.exchangeRate,
    markupPercentage: p.markupPercentage,
    taxes: p.taxes,
    agencyCommission: p.agencyCommission,
    minimumDeposit: p.minimumDeposit,
    administrativeFee: p.administrativeFee,
    medicalAssistance: p.medicalAssistance,
    profitability: p.profitability,
    freelanceCommission: p.freelanceCommission,
    selectedHotelId: p.selectedHotelId,
    days: p.days,
    amortizationSchedule: p.amortizationSchedule,
    departures: p.departures,
    expiresAt: p.expiresAt,
    inclusions: p.inclusions,
    exclusions: p.exclusions,
    policies: p.policies,
  }));

  return JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      packages: portable,
    },
    null,
    2
  );
}
