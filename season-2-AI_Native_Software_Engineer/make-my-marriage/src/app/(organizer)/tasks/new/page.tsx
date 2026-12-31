import { eventWorkspace, EventFrame } from "@/features/events/frame";
import { CreateTask } from "@/features/tasks/create-task";
import { browse } from "@/lib/contracts/tasks";
import { taskCategories } from "@/server/modules/tasks/service";
export const metadata = {
  title: "Create Task",
  robots: { index: false, follow: false },
};
export default async function NewTask({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, wedding } = await eventWorkspace();
  const query = browse(await searchParams);
  return (
    <EventFrame tasks user={user} wedding={wedding}>
      <CreateTask
        key={user.id + ":" + wedding.id}
        current={user.id}
        returnPage={query}
        weddingId={wedding.id}
        timezone={wedding.timezone}
        categories={await taskCategories(wedding.id)}
      />
    </EventFrame>
  );
}
