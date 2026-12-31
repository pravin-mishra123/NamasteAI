import Link from "next/link";
import { EventFrame, eventWorkspace } from "@/features/events/frame";
import { StarterChecklist } from "@/features/tasks/starter";
import { importedIds } from "@/server/modules/tasks/starter";
import { browse, taskPath } from "@/lib/contracts/tasks";
export const metadata = {
  title: "Wedding Starter Checklist",
  robots: { index: false, follow: false },
};
export default async function Starter({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, wedding } = await eventWorkspace();
  const existing = await importedIds(wedding.id).catch(() => null);
  return (
    <EventFrame tasks user={user} wedding={wedding}>
      {existing ? (
        <StarterChecklist
          key={user.id + wedding.id}
          existing={existing}
          current={user.id}
          weddingId={wedding.id}
          back={taskPath("/tasks", browse(await searchParams))}
        />
      ) : (
        <p role="alert">
          We couldn’t load the starter checklist.{" "}
          <Link href="/tasks/starter">Try again</Link>
        </p>
      )}
    </EventFrame>
  );
}
