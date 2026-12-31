import { eventWorkspace, EventFrame } from "@/features/events/frame";
import { TaskList } from "@/features/tasks/list";
import { filterChoices } from "@/server/modules/tasks/search";
import { Explorer } from "@/features/tasks/explorer";
import { taskPath, taskQuery, layoutKey } from "@/lib/contracts/tasks";
import { cookies } from "next/headers";
import { TaskBoard } from "@/features/tasks/board";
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
  if (!q.layout && (await cookies()).get(layoutKey(user.id))?.value === "board")
    q.layout = "board";
  const board = q.layout === "board";
  const [tasks, choices, categories] = await Promise.all([
    listTasks(wedding, q, user.id, board).catch(() => null),
    filterChoices(wedding.id).catch(() => null),
    taskCategories(wedding.id, q.categoryId).catch(() => null),
  ]);
  if (
    !board &&
    tasks &&
    query.data.page > Math.max(tasks.pagination.totalPages, 1)
  )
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
        {tasks &&
          (board && tasks.data.length ? (
            <TaskBoard
              key={user.id + wedding.id}
              data={tasks.data}
              current={user.id}
              weddingId={wedding.id}
              timezone={wedding.timezone}
              query={q}
            />
          ) : (
            <TaskList
              query={q}
              weddingId={wedding.id}
              {...tasks}
              current={user.id}
              timezone={wedding.timezone}
            />
          ))}
      </Explorer>
    </EventFrame>
  );
}
