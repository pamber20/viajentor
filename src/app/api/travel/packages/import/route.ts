import { z } from "zod";
import { apiError, parseBody, withAuth } from "@/lib/api";
import { createPackagesBulk } from "@/server/travel/packages";
import type {
  TravelCurrency,
  TravelDay,
  TravelPackageDeparture,
} from "@/lib/travel/types";

export const dynamic = "force-dynamic";

const departureSchema = z.object({
  id: z.string().min(1),
  startDate: z.string().min(1, "La fecha de salida es obligatoria"),
  endDate: z.string().min(1, "La fecha de regreso es obligatoria"),
  nights: z.number().int().min(0).default(0),
  days: z.array(z.any()).min(1, "Cada salida debe tener al menos un día") as z.ZodType<TravelDay[]>,
  selectedHotelId: z.string().optional().nullable(),
  amortizationSchedule: z.array(z.any()).optional().nullable(),
  spots: z.number().int().min(0).optional().nullable(),
  bookingDeadline: z.string().min(1, "La fecha de vencimiento es obligatoria"),
  status: z.enum(["active", "closed"]).default("active"),
}) as z.ZodType<TravelPackageDeparture>;

const importPackageItemSchema = z.object({
  title: z.string().trim().min(2, "El título debe tener al menos 2 caracteres"),
  description: z.string().trim().optional().nullable(),
  destination: z.string().trim().min(2, "El destino es obligatorio"),
  originCity: z.string().trim().optional().nullable(),
  departureAirport: z.string().trim().optional().nullable(),
  arrivalAirport: z.string().trim().optional().nullable(),
  flightType: z.enum(["round-trip", "one-way"]).optional().nullable(),
  startDate: z.string().min(1, "La fecha de salida es obligatoria"),
  endDate: z.string().min(1, "La fecha de regreso es obligatoria"),
  nights: z.number().int().min(0).default(0),
  passengers: z.number().int().min(1).default(1),
  childPassengers: z.number().int().min(0).default(0),
  currency: z.enum(["COP", "USD", "EUR"]).default("COP") as z.ZodType<TravelCurrency>,
  exchangeRate: z.number().positive().default(1),
  markupPercentage: z.number().min(0).default(15),
  taxes: z.number().min(0).default(0),
  agencyCommission: z.number().min(0).default(0),
  minimumDeposit: z.number().min(0).default(0),
  administrativeFee: z.number().min(0).default(0),
  medicalAssistance: z.number().min(0).default(0),
  profitability: z.number().min(0).default(75),
  freelanceCommission: z.number().min(0).default(10),
  selectedHotelId: z.string().optional().nullable(),
  days: z.array(z.any()).min(1, "Debe tener al menos un día de itinerario") as z.ZodType<TravelDay[]>,
  amortizationSchedule: z.array(z.any()).optional().nullable(),
  departures: z.array(departureSchema).optional().nullable(),
  expiresAt: z.string().optional().nullable(),
  inclusions: z.string().optional().nullable(),
  exclusions: z.string().optional().nullable(),
  policies: z.string().optional().nullable(),
  /** Por defecto en borrador para onboarding seguro de nuevas agencias. */
  status: z.enum(["draft", "active", "archived"]).default("draft"),
});

const bulkImportPackagesSchema = z.object({
  packages: z
    .array(importPackageItemSchema)
    .min(1, "Debe enviar al menos un paquete turístico")
    .max(100, "Máximo 100 paquetes por importación"),
});

export const POST = withAuth(async (session, req: Request) => {
  const parsed = await parseBody(req, bulkImportPackagesSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await createPackagesBulk(
      session.organizationId,
      parsed.data.packages.map((p) => ({
        ...p,
        status: "draft",
      }))
    );

    return Response.json(
      {
        success: true,
        count: result.count,
        packages: result.packages,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[packages/import] error al importar paquetes:", err);
    return apiError(
      500,
      "package_import_error",
      err instanceof Error ? err.message : "Error al importar paquetes turísticos"
    );
  }
});
