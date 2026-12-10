import { z } from "zod";
import { parseBody, withAuth } from "@/lib/api";
import {
  TRAVEL_TASK_KINDS,
  TRAVEL_TASK_PRIORITIES,
  type TravelTaskKind,
  type TravelTaskStatus,
} from "@/lib/travel/tasks";
import {
  createTravelTask,
  getTravelOpsSettings,
  listTravelTasks,
  syncAutomatedTasks,
} from "@/server/travel/tasks";

export const dynamic = "force-dynamic";

const createTaskSchema = z.object({
  title: z.string().trim().min(2, "El título es obligatorio").max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (YYYY-MM-DD)"),
  priority: z.enum(TRAVEL_TASK_PRIORITIES).default("normal"),
  kind: z.enum(TRAVEL_TASK_KINDS).default("manual"),
  contactId: z.string().optional().nullable(),
  quoteId: z.string().optional().nullable(),
});

export const GET = withAuth(async (session, req: Request) => {
  const url = new URL(req.url);
  const status = (url.searchParams.get("status") ?? "pending") as
    | TravelTaskStatus
    | "all";
  const kind = (url.searchParams.get("kind") ?? "all") as TravelTaskKind | "all";
  const forceSync = url.searchParams.get("sync") === "1";

  const syncResult = await syncAutomatedTasks(session.organizationId, {
    force: forceSync,
  });

  const [tasks, settings] = await Promise.all([
    listTravelTasks(session.organizationId, { status, kind }),
    getTravelOpsSettings(session.organizationId),
  ]);

  return Response.json(
    { tasks, settings, sync: syncResult },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
});

export const POST = withAuth(async (session, req: Request) => {
  const body = await parseBody(req, createTaskSchema);
  if (!body.ok) return body.response;

  const task = await createTravelTask({
    organizationId: session.organizationId,
    title: body.data.title,
    description: body.data.description,
    dueDate: body.data.dueDate,
    priority: body.data.priority ?? "normal",
    kind: body.data.kind ?? "manual",
    contactId: body.data.contactId,
    quoteId: body.data.quoteId,
    assignedUserId: session.userId,
  });

  return Response.json({ task }, { status: 201 });
});
