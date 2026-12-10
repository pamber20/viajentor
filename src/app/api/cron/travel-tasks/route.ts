import { getDb, schema } from "@/lib/db";
import { extractTravelOpsSettings } from "@/lib/travel/tasks";
import { syncAutomatedTasks } from "@/server/travel/tasks";

export const dynamic = "force-dynamic";

/**
 * Endpoint cron opcional para disparar la sincronización de tareas y alertas por correo SMTP
 * en todas las organizaciones (protegido por `CRON_SECRET`).
 */
export async function POST(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return Response.json(
      { error: "CRON_SECRET no está configurado en el servidor" },
      { status: 503 }
    );
  }
  const authHeader = req.headers.get("authorization") ?? "";
  if (authHeader !== `Bearer ${cronSecret}`) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }

  const db = getDb();
  const orgs = await db
    .select({ id: schema.organization.id, metadata: schema.organization.metadata })
    .from(schema.organization);

  let totalCreated = 0;
  let totalResolved = 0;
  let totalEmailed = 0;

  for (const org of orgs) {
    const ops = extractTravelOpsSettings(org.metadata);
    const res = await syncAutomatedTasks(org.id, {
      force: true,
      sendEmails: ops.emailAlertsEnabled,
    });
    totalCreated += res.created;
    totalResolved += res.resolved;
    totalEmailed += res.emailed;
  }

  return Response.json({
    ok: true,
    organizationsProcessed: orgs.length,
    created: totalCreated,
    resolved: totalResolved,
    emailed: totalEmailed,
  });
}
