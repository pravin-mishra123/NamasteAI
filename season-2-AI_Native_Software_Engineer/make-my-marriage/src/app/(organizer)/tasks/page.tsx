import { eventWorkspace, EventFrame } from "@/features/events/frame";
import { TaskList } from "@/features/tasks/list";
import { filterChoices } from "@/server/modules/tasks/search";
import { Explorer } from "@/features/tasks/explorer";
import { taskPath, taskQuery } from "@/lib/contracts/tasks";
import { listTasks, taskCategories } from "@/server/modules/tasks/service";
import { redirect } from "next/navigation";
export const metadata = {
  title: "Tasks & Checklist",
  robots: { index: false, follow: false },
};
export default async function Tasks({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, wedding } = await eventWorkspace();
  const query = taskQuery.safeParse(await searchParams);
  if (!query.success) redirect("/tasks");
  const q = query.data;
  const [tasks, choices, categories] = await Promise.all([
    listTasks(wedding, q, user.id).catch(() => null),
    filterChoices(wedding.id).catch(() => null),
    taskCategories(wedding.id, q.categoryId).catch(() => null),
  ]);
  if (tasks && query.data.page > Math.max(tasks.pagination.totalPages, 1))
    redirect(taskPath("/tasks", { ...q, page: 1 }));
  return (
    <EventFrame tasks user={user} wedding={wedding}>
      <Explorer
        query={q}
        choices={choices}
        categories={categories}
        current={user.id}
        total={tasks?.pagination.total}
      >
        {tasks && (
          <TaskList
            query={q}
            weddingId={wedding.id}
            {...tasks}
            current={user.id}
            timezone={wedding.timezone}
          />
        )}
      </Explorer>
    </EventFrame>
  );
}
