import { z } from "zod";
import { apiError, parseBody, withAuth } from "@/lib/api";
import { clientTravelProfileSchema } from "@/lib/travel/client-profile";
import {
  getClientFullProfile,
  updateClientProfile,
} from "@/server/travel/client-profile";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const patchProfileSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().email("Correo inválido").optional().or(z.literal("")).nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
  travelProfile: clientTravelProfileSchema.optional(),
});

export const GET = withAuth(async (session, _req: Request, ctx: RouteContext) => {
  const { id } = await ctx.params;
  const profile = await getClientFullProfile(session.organizationId, id);
  if (!profile) {
    return apiError(404, "not_found", "Contacto no encontrado");
  }
  return Response.json(
    { profile },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
});

export const PATCH = withAuth(async (session, req: Request, ctx: RouteContext) => {
  const { id } = await ctx.params;
  const body = await parseBody(req, patchProfileSchema);
  if (!body.ok) return body.response;

  const updated = await updateClientProfile(session.organizationId, id, {
    name: body.data.name,
    email: body.data.email,
    notes: body.data.notes,
    travelProfile: body.data.travelProfile,
  });

  if (!updated) {
    return apiError(404, "not_found", "Contacto no encontrado");
  }

  return Response.json({ profile: updated });
});
