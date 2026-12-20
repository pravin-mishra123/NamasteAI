import { redirect } from "next/navigation";
import { eventQuery } from "@/lib/contracts/events";
import { listEvents } from "@/server/modules/events/schedule";
import { EventFrame, eventWorkspace } from "@/features/events/frame";
import { Schedule } from "@/features/events/schedule";

export const metadata = {
  title: "Wedding Events",
  robots: { index: false, follow: false },
};
export default async function Events({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { user, wedding } = await eventWorkspace();
  const query = eventQuery.safeParse({ page: (await searchParams).page });
  if (!query.success) redirect("/events");
  const { data, pagination } = await listEvents(wedding.id, query.data);
  if (pagination.page > Math.max(1, pagination.totalPages)) redirect("/events");
  return (
    <EventFrame user={user} wedding={wedding}>
      <Schedule
        events={data}
        pagination={pagination}
        timezone={wedding.timezone}
      />
    </EventFrame>
  );
}
