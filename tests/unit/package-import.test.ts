import { describe, expect, it } from "vitest";
import {
  buildPackagesCsvTemplate,
  buildPackagesExportJson,
  parsePackagesCsv,
  parsePackagesJson,
} from "@/lib/travel/package-import";
import type { TravelPackageDto } from "@/server/travel/packages";

describe("Importación y exportación de paquetes turísticos en borrador", () => {
  it("parsea la plantilla CSV descargable y deja todos los paquetes en estado draft", () => {
    const template = buildPackagesCsvTemplate();
    const rows = parsePackagesCsv(template);

    expect(rows).toHaveLength(2);
    expect(rows[0]!.isValid).toBe(true);
    expect(rows[0]!.payload?.status).toBe("draft");
    expect(rows[0]!.payload?.title).toBe("Cartagena Encanto Caribeño");
    expect(rows[0]!.payload?.destination).toBe("Cartagena");
    expect(rows[0]!.payload?.departures).toHaveLength(1);
    expect(rows[0]!.payload?.departures?.[0]?.bookingDeadline).toBe("2027-05-03");
    expect(rows[0]!.payload?.days.length).toBeGreaterThanOrEqual(5);

    expect(rows[1]!.isValid).toBe(true);
    expect(rows[1]!.payload?.status).toBe("draft");
    expect(rows[1]!.payload?.minimumDeposit).toBe(500000);
  });

  it("detecta delimitador punto y coma, calcula noches y fecha de vencimiento por defecto, y marca filas inválidas", () => {
    const csv = [
      "titulo;destino;origen;fecha_salida;fecha_regreso;precio_vuelo;hotel;precio_hotel",
      "San Andrés Express;San Andrés;Medellín;2027-08-10;2027-08-14;600.000;Sol Caribe;1.200.000",
      "Sin fechas;Cancún;Bogotá;;;;;",
    ].join("\n");

    const rows = parsePackagesCsv(csv);
    expect(rows).toHaveLength(2);

    expect(rows[0]!.isValid).toBe(true);
    expect(rows[0]!.payload?.status).toBe("draft");
    expect(rows[0]!.payload?.nights).toBe(4);
    expect(rows[0]!.payload?.expiresAt).toBe("2027-08-03");

    expect(rows[1]!.isValid).toBe(false);
    expect(rows[1]!.error).toContain("fecha_salida");
  });

  it("exporta a JSON portable e importa preservando múltiples salidas siempre en estado draft", () => {
    const samplePkg = {
      id: "pkg_orig",
      organizationId: "org_origen",
      title: "Cancún Multi-Salida",
      description: "Playa todo incluido",
      destination: "Cancún",
      originCity: "Bogotá",
      departureAirport: "BOG",
      arrivalAirport: "CUN",
      flightType: "round-trip",
      startDate: "2027-05-01",
      endDate: "2027-05-05",
      nights: 4,
      passengers: 1,
      childPassengers: 0,
      currency: "COP",
      exchangeRate: 1,
      markupPercentage: 15,
      taxes: 0,
      agencyCommission: 0,
      minimumDeposit: 500000,
      administrativeFee: 0,
      medicalAssistance: 80000,
      profitability: 75,
      freelanceCommission: 10,
      selectedHotelId: "h1",
      days: [
        {
          id: "day-1",
          dayNumber: 1,
          items: [
            {
              id: "h1",
              type: "Hotel",
              title: "Riu Cancún",
              description: "4 noches Todo Incluido",
              netPrice: 1800000,
              markup: 15,
              totalPrice: 2070000,
              pricePerPerson: true,
              netPriceAdult: 1800000,
            },
          ],
        },
      ],
      amortizationSchedule: [],
      departures: [
        {
          id: "dep-1",
          startDate: "2027-05-01",
          endDate: "2027-05-05",
          nights: 4,
          days: [
            {
              id: "dep-1-day-1",
              dayNumber: 1,
              items: [],
            },
          ],
          spots: 12,
          bookingDeadline: "2027-04-20",
          status: "active",
        },
        {
          id: "dep-2",
          startDate: "2027-06-01",
          endDate: "2027-06-05",
          nights: 4,
          days: [
            {
              id: "dep-2-day-1",
              dayNumber: 1,
              items: [],
            },
          ],
          spots: 10,
          bookingDeadline: "2027-05-20",
          status: "active",
        },
      ],
      expiresAt: "2027-04-20",
      inclusions: "Vuelos y hotel",
      exclusions: "Propinas",
      policies: "No reembolsable",
      status: "active",
      totals: {} as TravelPackageDto["totals"],
      services: {
        hasFlight: false,
        hasHotel: true,
        hasTransfers: false,
        hasActivities: false,
        hasAssistance: true,
      },
      createdAt: "2026-12-01T00:00:00Z",
      updatedAt: "2026-12-01T00:00:00Z",
    } as TravelPackageDto;

    const json = buildPackagesExportJson([samplePkg]);
    expect(json).not.toContain("org_origen");

    const parsed = parsePackagesJson(json);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]!.isValid).toBe(true);
    expect(parsed[0]!.departuresCount).toBe(2);
    expect(parsed[0]!.payload?.status).toBe("draft");
    expect(parsed[0]!.payload?.departures).toHaveLength(2);
    expect(parsed[0]!.payload?.departures?.[1]?.bookingDeadline).toBe("2027-05-20");
  });
});
