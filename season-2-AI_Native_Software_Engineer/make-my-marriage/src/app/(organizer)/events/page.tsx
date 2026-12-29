import { redirect } from "next/navigation";
import { coordinatorDirectory } from "@/server/modules/organizers/team";
import { calendarMonth } from "@/server/modules/events/calendar";
import { Calendar } from "@/features/events/calendar";
import {
  scheduleContext,
  calendarUrl,
  type BrowseParams,
} from "@/features/events/calendar-links";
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
  searchParams: Promise<BrowseParams>;
}) {
  const { user, wedding } = await eventWorkspace();
  const params = await searchParams;
  const {
    result: query,
    query: q,
    filter: status,
    selected,
    calendarDate,
  } = scheduleContext(params);
  if (!query.success) redirect("/events");
  if (params.view === "calendar") {
    if (!selected)
      redirect(calendarUrl(wedding.weddingDate.slice(0, 10), q, status));
    const [data, coordinators] = await Promise.all([
      calendarMonth(wedding, selected, query.data),
      coordinatorDirectory(wedding.id),
    ]);
    return (
      <EventFrame user={user} wedding={wedding}>
        <Calendar
          current={user.id}
          coordinators={coordinators}
          key={data.month}
          data={data}
          initial={selected}
          query={q}
          status={status}
          revision={wedding.revision}
          timezone={wedding.timezone}
        />
      </EventFrame>
    );
  }
  const [{ data, pagination }, coordinators] = await Promise.all([
    listEvents(wedding, query.data),
    coordinatorDirectory(wedding.id),
  ]);
  if (pagination.page > Math.max(1, pagination.totalPages))
    redirect(
      eventUrl(q, status, {
        page: Math.max(1, pagination.totalPages),
        calendarDate,
      }),
    );
  return (
    <EventFrame user={user} wedding={wedding}>
      <Schedule
        current={user.id}
        coordinators={coordinators}
        calendarDate={calendarDate}
        weddingDate={wedding.weddingDate.slice(0, 10)}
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
