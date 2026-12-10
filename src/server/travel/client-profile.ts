import { desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { scoped } from "@/lib/db/tenant";
import {
  normalizeClientTravelProfile,
  type ClientTravelProfile,
} from "@/lib/travel/client-profile";
import { listQuotes, type TravelQuoteDto } from "@/server/travel/quotes";

export interface ClientFullProfileDto {
  contact: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    channel: string;
    waIdentity: string;
    notes: string | null;
    createdAt: string;
    updatedAt: string;
  };
  travelProfile: ClientTravelProfile;
  conversationId: string | null;
  quotes: TravelQuoteDto[];
  trips: TravelQuoteDto[];
  vouchersByQuoteId: Record<string, { id: string; voucherNumber: string }>;
  paymentsByQuoteId: Record<string, { totalPaid: number; count: number }>;
  metrics: {
    totalQuotes: number;
    totalTrips: number;
    totalPaidCop: number;
    totalBookedCop: number;
  };
}

export async function getClientFullProfile(
  organizationId: string,
  contactId: string
): Promise<ClientFullProfileDto | null> {
  const db = getDb();
  const [contact] = await db
    .select()
    .from(schema.contact)
    .where(
      scoped(
        schema.contact.organizationId,
        organizationId,
        eq(schema.contact.id, contactId)
      )
    )
    .limit(1);

  if (!contact) return null;

  const [quotes, trips, convRows] = await Promise.all([
    listQuotes({ organizationId, contactId, isBooking: false }),
    listQuotes({ organizationId, contactId, isBooking: true }),
    db
      .select({ id: schema.conversation.id })
      .from(schema.conversation)
      .where(
        scoped(
          schema.conversation.organizationId,
          organizationId,
          eq(schema.conversation.contactId, contactId)
        )
      )
      .orderBy(desc(schema.conversation.lastMessageAt))
      .limit(1),
  ]);

  const allQuoteIds = [...quotes, ...trips].map((q) => q.id);

  const vouchersByQuoteId: Record<string, { id: string; voucherNumber: string }> = {};
  const paymentsByQuoteId: Record<string, { totalPaid: number; count: number }> = {};

  if (allQuoteIds.length > 0) {
    const [voucherRows, paymentRows] = await Promise.all([
      db
        .select({
          id: schema.travelVoucher.id,
          quoteId: schema.travelVoucher.quoteId,
          voucherNumber: schema.travelVoucher.voucherNumber,
        })
        .from(schema.travelVoucher)
        .where(
          scoped(
            schema.travelVoucher.organizationId,
            organizationId,
            inArray(schema.travelVoucher.quoteId, allQuoteIds)
          )
        ),
      db
        .select({
          quoteId: schema.travelPayment.quoteId,
          amount: schema.travelPayment.amount,
        })
        .from(schema.travelPayment)
        .where(
          scoped(
            schema.travelPayment.organizationId,
            organizationId,
            inArray(schema.travelPayment.quoteId, allQuoteIds)
          )
        ),
    ]);

    for (const v of voucherRows) {
      vouchersByQuoteId[v.quoteId] = { id: v.id, voucherNumber: v.voucherNumber };
    }
    for (const p of paymentRows) {
      const curr = paymentsByQuoteId[p.quoteId] ?? { totalPaid: 0, count: 0 };
      curr.totalPaid += Number(p.amount ?? 0);
      curr.count += 1;
      paymentsByQuoteId[p.quoteId] = curr;
    }
  }

  let totalPaidCop = 0;
  let totalBookedCop = 0;
  for (const trip of trips) {
    totalBookedCop += Number(trip.totals?.finalTotal ?? 0);
    totalPaidCop += paymentsByQuoteId[trip.id]?.totalPaid ?? 0;
  }

  return {
    contact: {
      id: contact.id,
      name: contact.name,
      phone: contact.phone ?? null,
      email: contact.email ?? null,
      channel: contact.channel,
      waIdentity: contact.waIdentity,
      notes: contact.notes ?? null,
      createdAt: contact.createdAt.toISOString(),
      updatedAt: contact.updatedAt.toISOString(),
    },
    travelProfile: normalizeClientTravelProfile(contact.travelProfile),
    conversationId: convRows[0]?.id ?? null,
    quotes,
    trips,
    vouchersByQuoteId,
    paymentsByQuoteId,
    metrics: {
      totalQuotes: quotes.length,
      totalTrips: trips.length,
      totalPaidCop,
      totalBookedCop,
    },
  };
}

export async function updateClientProfile(
  organizationId: string,
  contactId: string,
  patch: {
    name?: string;
    email?: string | null;
    notes?: string | null;
    travelProfile?: unknown;
  }
): Promise<ClientFullProfileDto | null> {
  const db = getDb();
  const [existing] = await db
    .select({ id: schema.contact.id })
    .from(schema.contact)
    .where(
      scoped(
        schema.contact.organizationId,
        organizationId,
        eq(schema.contact.id, contactId)
      )
    )
    .limit(1);

  if (!existing) return null;

  await db
    .update(schema.contact)
    .set({
      ...(patch.name?.trim() ? { name: patch.name.trim(), nameSource: "manual" as const } : {}),
      ...(patch.email !== undefined ? { email: patch.email?.trim() || null } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes?.trim() || null } : {}),
      ...(patch.travelProfile !== undefined
        ? { travelProfile: normalizeClientTravelProfile(patch.travelProfile) }
        : {}),
      updatedAt: new Date(),
    })
    .where(
      scoped(
        schema.contact.organizationId,
        organizationId,
        eq(schema.contact.id, contactId)
      )
    );

  return getClientFullProfile(organizationId, contactId);
}
