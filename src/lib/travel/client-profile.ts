import { z } from "zod";
import { getTodayIsoDate } from "./departures";

export const DOCUMENT_CATEGORIES = [
  "passport",
  "visa",
  "id_card",
  "vaccine",
  "insurance",
  "other",
] as const;

export type ClientDocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const DOCUMENT_CATEGORY_LABELS: Record<ClientDocumentCategory, string> = {
  passport: "Pasaporte",
  visa: "Visa",
  id_card: "Documento de identidad",
  vaccine: "Certificado de vacunas",
  insurance: "Asistencia / Seguro",
  other: "Otro documento",
};

export const clientDocumentSchema = z.object({
  id: z.string().min(1),
  category: z.enum(DOCUMENT_CATEGORIES).default("other"),
  label: z.string().trim().min(1).max(120),
  documentNumber: z.string().trim().max(80).optional().default(""),
  issuingCountry: z.string().trim().max(80).optional().default(""),
  expiresAt: z.string().trim().max(20).optional().default(""),
  notes: z.string().trim().max(1000).optional().default(""),
});

export const clientCompanionSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  relationship: z.string().trim().max(60).optional().default(""),
  documentNumber: z.string().trim().max(80).optional().default(""),
  birthDate: z.string().trim().max(20).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
});

export const clientTravelProfileSchema = z.object({
  preferences: z
    .object({
      preferredAirline: z.string().trim().max(100).optional().default(""),
      seatPreference: z.string().trim().max(80).optional().default(""),
      roomPreference: z.string().trim().max(100).optional().default(""),
      boardBasis: z.string().trim().max(80).optional().default(""),
      budgetRange: z.string().trim().max(100).optional().default(""),
      favoriteDestinations: z.string().trim().max(300).optional().default(""),
      notes: z.string().trim().max(1000).optional().default(""),
    })
    .optional()
    .default({}),
  specialNeeds: z
    .object({
      dietaryNotes: z.string().trim().max(1000).optional().default(""),
      mobilityNotes: z.string().trim().max(1000).optional().default(""),
      medicalNotes: z.string().trim().max(1000).optional().default(""),
    })
    .optional()
    .default({}),
  passport: z
    .object({
      number: z.string().trim().max(80).optional().default(""),
      issuingCountry: z.string().trim().max(80).optional().default(""),
      nationality: z.string().trim().max(80).optional().default(""),
      issuedAt: z.string().trim().max(20).optional().default(""),
      expiresAt: z.string().trim().max(20).optional().default(""),
      notes: z.string().trim().max(1000).optional().default(""),
    })
    .optional()
    .default({}),
  emergencyContact: z
    .object({
      name: z.string().trim().max(120).optional().default(""),
      relationship: z.string().trim().max(60).optional().default(""),
      phone: z.string().trim().max(40).optional().default(""),
    })
    .optional()
    .default({}),
  documents: z.array(clientDocumentSchema).max(50).optional().default([]),
  companions: z.array(clientCompanionSchema).max(30).optional().default([]),
});

export type ClientDocumentRecord = z.infer<typeof clientDocumentSchema>;
export type ClientCompanion = z.infer<typeof clientCompanionSchema>;
export type ClientTravelProfile = z.infer<typeof clientTravelProfileSchema>;

export const EMPTY_CLIENT_TRAVEL_PROFILE: ClientTravelProfile = {
  preferences: {
    preferredAirline: "",
    seatPreference: "",
    roomPreference: "",
    boardBasis: "",
    budgetRange: "",
    favoriteDestinations: "",
    notes: "",
  },
  specialNeeds: {
    dietaryNotes: "",
    mobilityNotes: "",
    medicalNotes: "",
  },
  passport: {
    number: "",
    issuingCountry: "",
    nationality: "",
    issuedAt: "",
    expiresAt: "",
    notes: "",
  },
  emergencyContact: {
    name: "",
    relationship: "",
    phone: "",
  },
  documents: [],
  companions: [],
};

export function normalizeClientTravelProfile(raw: unknown): ClientTravelProfile {
  const parsed = clientTravelProfileSchema.safeParse(raw ?? {});
  if (!parsed.success) {
    return structuredClone(EMPTY_CLIENT_TRAVEL_PROFILE);
  }
  return parsed.data;
}

export type DocumentExpiryStatus = "expired" | "expiring_soon" | "valid" | "unknown";

/**
 * Evaluates a passport or document expiration date (`YYYY-MM-DD`).
 * - `expired`: strictly before `referenceDate`
 * - `expiring_soon`: within the next 180 days (~6 months, standard international travel rule)
 * - `valid`: more than 180 days remaining
 */
export function getDocumentExpiryStatus(
  expiresAt?: string | null,
  referenceDate: string = getTodayIsoDate()
): { status: DocumentExpiryStatus; daysRemaining: number | null } {
  if (!expiresAt || !/^\d{4}-\d{2}-\d{2}$/.test(expiresAt)) {
    return { status: "unknown", daysRemaining: null };
  }
  const expMs = Date.parse(`${expiresAt}T00:00:00Z`);
  const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
  if (!Number.isFinite(expMs) || !Number.isFinite(refMs)) {
    return { status: "unknown", daysRemaining: null };
  }
  const daysRemaining = Math.round((expMs - refMs) / 86_400_000);
  if (daysRemaining < 0) return { status: "expired", daysRemaining };
  if (daysRemaining <= 180) return { status: "expiring_soon", daysRemaining };
  return { status: "valid", daysRemaining };
}
