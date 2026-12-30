import { eventWorkspace, EventFrame } from "@/features/events/frame";
import { TaskList } from "@/features/tasks/list";
import { taskQuery } from "@/lib/contracts/tasks";
import { listTasks } from "@/server/modules/tasks/service";
import { redirect } from "next/navigation";
export const metadata = {
  title: "Tasks & Checklist",
  robots: { index: false, follow: false },
};
export default async function Tasks({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { user, wedding } = await eventWorkspace();
  const query = taskQuery.safeParse({ page: (await searchParams).page });
  if (!query.success) redirect("/tasks");
  const tasks = await listTasks(wedding, query.data);
  if (query.data.page > Math.max(tasks.pagination.totalPages, 1))
    redirect("/tasks");
  return (
    <EventFrame tasks user={user} wedding={wedding}>
      <TaskList
        weddingId={wedding.id}
        {...tasks}
        current={user.id}
        timezone={wedding.timezone}
      />
    </EventFrame>
  );
}
