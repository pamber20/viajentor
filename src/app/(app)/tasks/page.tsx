import { requireSession } from "@/lib/auth/session";
import { canConfigure } from "@/lib/auth/roles";
import {
  getTravelOpsSettings,
  listTravelTasks,
  syncAutomatedTasks,
} from "@/server/travel/tasks";
import { TasksClient } from "@/components/travel/tasks/tasks-client";

export const dynamic = "force-dynamic";

export default async function TravelTasksPage() {
  const session = await requireSession();
  await syncAutomatedTasks(session.organizationId).catch(() => {});

  const [initialTasks, initialSettings] = await Promise.all([
    listTravelTasks(session.organizationId, { status: "all" }),
    getTravelOpsSettings(session.organizationId),
  ]);

  return (
    <TasksClient
      initialTasks={initialTasks}
      initialSettings={initialSettings}
      canManageSettings={canConfigure(session.role)}
    />
  );
}
