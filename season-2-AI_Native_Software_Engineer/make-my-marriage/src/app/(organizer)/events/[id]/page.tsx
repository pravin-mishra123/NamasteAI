import { EventFrame, eventWorkspace } from "@/features/events/frame";
import { Details } from "@/features/events/details";
import { eventUrl } from "@/features/events/time";
import { eventQuery } from "@/lib/contracts/events";
import { findEvent } from "@/server/modules/events/manage";
import { notFound } from "next/navigation";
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
  const { q, status, page } = await searchParams;
  const filters = eventQuery.safeParse({ q, status, page });
  const backHref = filters.success
    ? eventUrl(
        filters.data.q ?? "",
        filters.data.status ?? "",
        filters.data.page,
      )
    : "/events";
  return (
    <EventFrame user={user} wedding={wedding}>
      <Details
        backHref={backHref}
        event={event}
        timezone={wedding.timezone}
        revision={wedding.revision}
      />
    </EventFrame>
  );
}
