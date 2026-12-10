import { z } from "zod";
import { apiError, parseBody, withAuth } from "@/lib/api";
import {
  TRAVEL_TASK_PRIORITIES,
  TRAVEL_TASK_STATUSES,
} from "@/lib/travel/tasks";
import { deleteTravelTask, updateTravelTask } from "@/server/travel/tasks";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const patchTaskSchema = z.object({
  status: z.enum(TRAVEL_TASK_STATUSES).optional(),
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  priority: z.enum(TRAVEL_TASK_PRIORITIES).optional(),
});

export const PATCH = withAuth(async (session, req: Request, ctx: RouteContext) => {
  const { id } = await ctx.params;
  const body = await parseBody(req, patchTaskSchema);
  if (!body.ok) return body.response;

  const task = await updateTravelTask(session.organizationId, id, body.data);
  if (!task) {
    return apiError(404, "not_found", "Tarea no encontrada");
  }
  return Response.json({ task });
});

export const DELETE = withAuth(async (session, _req: Request, ctx: RouteContext) => {
  const { id } = await ctx.params;
  const deleted = await deleteTravelTask(session.organizationId, id);
  if (!deleted) {
    return apiError(404, "not_found", "Tarea no encontrada");
  }
  return Response.json({ ok: true });
});
