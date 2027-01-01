import { EventFrame, eventWorkspace } from "@/features/events/frame";
import { ManageCategories } from "@/features/categories/manage";
import { browse, taskPath } from "@/lib/contracts/tasks";
import { categories } from "@/server/modules/wedding/categories";
export const metadata = {
  title: "Manage Task Categories",
  robots: { index: false, follow: false },
};
export default async function Categories({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, wedding } = await eventWorkspace();
  const rows = await categories(wedding.id).catch(() => null);
  return (
    <EventFrame tasks user={user} wedding={wedding}>
      <ManageCategories
        key={user.id + wedding.id}
        rows={rows}
        current={user.id}
        weddingId={wedding.id}
        back={taskPath("/tasks", browse(await searchParams))}
      />
    </EventFrame>
  );
}
