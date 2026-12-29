import { EventFrame, eventWorkspace } from "@/features/events/frame";
import { Details } from "@/features/events/details";
import { scheduleContext } from "@/features/events/calendar-links";
import { findEvent } from "@/server/modules/events/manage";
import { notFound } from "next/navigation";
import { coordinatorDirectory } from "@/server/modules/organizers/team";
export const metadata = {
  title: "Event Details",
  robots: { index: false, follow: false },
};
export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, wedding } = await eventWorkspace();
  const event = await findEvent(wedding, (await params).id);
  if (!event) notFound();
  const { backHref } = scheduleContext(await searchParams);
  return (
    <EventFrame user={user} wedding={wedding}>
      <Details
        current={user.id}
        coordinators={
          event.coordinatorId ? await coordinatorDirectory(wedding.id) : []
        }
        backHref={backHref}
        event={event}
        timezone={wedding.timezone}
        revision={wedding.revision}
      />
    </EventFrame>
  );
}
