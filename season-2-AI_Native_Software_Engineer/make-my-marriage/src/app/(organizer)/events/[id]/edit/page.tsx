import { EventFrame, eventWorkspace } from "@/features/events/frame";
import { CreateEvent } from "@/features/events/create-event";
import {
  scheduleContext,
  eventPath,
  type BrowseParams,
} from "@/features/events/calendar-links";
import { findEvent } from "@/server/modules/events/manage";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { statusLabels } from "@/features/events/time";
import styles from "@/features/events/events.module.css";
export const metadata = {
  title: "Edit Event",
  robots: { index: false, follow: false },
};
export default async function EditPage({
  params,
  searchParams,
}: {
  searchParams: Promise<BrowseParams>;
  params: Promise<{ id: string }>;
}) {
  const { user, wedding } = await eventWorkspace();
  const event = await findEvent(wedding, (await params).id);
  if (!event) notFound();
  const { backHref } = scheduleContext(await searchParams);
  const returnTo = eventPath(backHref, event.id);
  if (event.status !== "UPCOMING") redirect(returnTo);
  return (
    <EventFrame user={user} wedding={wedding}>
      <div className="mx-auto max-w-3xl">
        <a
          className="mb-5 inline-flex items-center gap-2 font-medium text-primary hover:underline"
          href={returnTo}
        >
          <ArrowLeft size={16} />
          Back to Event Details
        </a>
        <div className="flex flex-wrap items-center gap-3">
          <h1>Edit Event</h1>
          <span className={styles.badge} data-status={event.status}>
            {statusLabels[event.status]}
          </span>
        </div>
        <p className="mt-1 mb-6 text-muted-foreground">
          Update the details of your wedding celebration.
        </p>
        <CreateEvent
          current={user.id}
          key={event.id}
          returnTo={returnTo}
          initial={{
            id: wedding.id,
            timezone: wedding.timezone,
            revision: wedding.revision,
          }}
          event={event}
        />
      </div>
    </EventFrame>
  );
}
