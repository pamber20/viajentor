import { describe, expect, it } from "vitest";
import {
  EMPTY_CLIENT_TRAVEL_PROFILE,
  getDocumentExpiryStatus,
  normalizeClientTravelProfile,
} from "@/lib/travel/client-profile";

describe("Ficha única del cliente (ClientTravelProfile)", () => {
  it("normaliza perfiles vacíos o incompletos sin perder campos por defecto", () => {
    expect(normalizeClientTravelProfile(null)).toEqual(EMPTY_CLIENT_TRAVEL_PROFILE);
    expect(normalizeClientTravelProfile(undefined)).toEqual(EMPTY_CLIENT_TRAVEL_PROFILE);

    const partial = normalizeClientTravelProfile({
      preferences: { preferredAirline: "Avianca", seatPreference: "Ventana" },
      specialNeeds: { dietaryNotes: "Vegetariano", mobilityNotes: "Silla de ruedas" },
      passport: { number: "AP987654", expiresAt: "2028-05-10" },
      documents: [
        {
          id: "doc_1",
          category: "visa",
          label: "Visa USA B1/B2",
          documentNumber: "V-12345",
          expiresAt: "2030-01-15",
          notes: "Vigente para entradas múltiples",
        },
      ],
    });

    expect(partial.preferences.preferredAirline).toBe("Avianca");
    expect(partial.specialNeeds.dietaryNotes).toBe("Vegetariano");
    expect(partial.specialNeeds.mobilityNotes).toBe("Silla de ruedas");
    expect(partial.passport.number).toBe("AP987654");
    expect(partial.documents).toHaveLength(1);
    expect(partial.documents[0]?.label).toBe("Visa USA B1/B2");
  });

  it("calcula el semáforo de vencimiento de pasaporte y documentos (regla 6 meses)", () => {
    const ref = "2026-12-09";
    expect(getDocumentExpiryStatus("", ref)).toEqual({
      status: "unknown",
      daysRemaining: null,
    });
    expect(getDocumentExpiryStatus("2026-12-01", ref).status).toBe("expired");
    expect(getDocumentExpiryStatus("2027-03-01", ref).status).toBe("expiring_soon");
    expect(getDocumentExpiryStatus("2028-01-01", ref).status).toBe("valid");
  });
});
