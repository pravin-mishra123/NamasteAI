import { redirect } from "next/navigation";
import { eventQuery } from "@/lib/contracts/events";
import { listEvents } from "@/server/modules/events/schedule";
import { EventFrame, eventWorkspace } from "@/features/events/frame";
import { Schedule } from "@/features/events/schedule";
import { eventUrl } from "@/features/events/time";

export const metadata = {
  title: "Wedding Events",
  robots: { index: false, follow: false },
};
export default async function Events({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string; status?: string }>;
}) {
  const { user, wedding } = await eventWorkspace();
  const { page, q = "", status = "" } = await searchParams;
  const query = eventQuery.safeParse({ page, q, status: status || undefined });
  if (!query.success) redirect("/events");
  const { data, pagination } = await listEvents(wedding, query.data);
  if (pagination.page > Math.max(1, pagination.totalPages))
    redirect(eventUrl(q, status, Math.max(1, pagination.totalPages)));
  return (
    <EventFrame user={user} wedding={wedding}>
      <Schedule
        events={data}
        pagination={pagination}
        timezone={wedding.timezone}
        revision={wedding.revision}
        query={query.data.q ?? ""}
        status={status}
      />
    </EventFrame>
  );
}
