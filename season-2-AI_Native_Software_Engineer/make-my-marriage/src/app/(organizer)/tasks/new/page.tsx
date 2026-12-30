import { eventWorkspace, EventFrame } from "@/features/events/frame";
import { CreateTask } from "@/features/tasks/create-task";
import { taskQuery } from "@/lib/contracts/tasks";
import { taskCategories } from "@/server/modules/tasks/service";
export const metadata = {
  title: "Create Task",
  robots: { index: false, follow: false },
};
export default async function NewTask({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { user, wedding } = await eventWorkspace();
  const { page } = await searchParams;
  const query = taskQuery.safeParse({
    page: typeof page === "string" ? page : undefined,
  });
  return (
    <EventFrame tasks user={user} wedding={wedding}>
      <CreateTask
        key={user.id + ":" + wedding.id}
        current={user.id}
        returnPage={query.success ? query.data.page : 1}
        weddingId={wedding.id}
        timezone={wedding.timezone}
        categories={await taskCategories(wedding.id)}
      />
    </EventFrame>
  );
}
