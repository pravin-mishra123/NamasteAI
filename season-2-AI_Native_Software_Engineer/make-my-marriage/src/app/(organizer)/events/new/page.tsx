import Link from "next/link";
import { EventFrame, eventWorkspace } from "@/features/events/frame";
import { CreateEvent } from "@/features/events/create-event";
import {
  scheduleContext,
  type BrowseParams,
} from "@/features/events/calendar-links";
import { ArrowLeft } from "lucide-react";
export const metadata = {
  title: "Create Event",
  robots: { index: false, follow: false },
};
export default async function NewEvent({
  searchParams,
}: {
  searchParams: Promise<BrowseParams>;
}) {
  const { backHref, selected } = scheduleContext(await searchParams);
  const { user, wedding } = await eventWorkspace();
  return (
    <EventFrame user={user} wedding={wedding}>
      <div className="mx-auto max-w-3xl">
        <Link
          className="mb-5 inline-flex items-center gap-2 font-medium text-primary hover:underline"
          href={backHref}
        >
          <ArrowLeft size={16} />
          Back to Events
        </Link>
        <h1>Create Event</h1>
        <p className="mt-1 mb-6 text-muted-foreground">
          Add a ceremony or celebration to your wedding schedule.
        </p>
        <CreateEvent
          current={user.id}
          returnTo={backHref}
          date={selected}
          initial={{
            id: wedding.id,
            timezone: wedding.timezone,
            revision: wedding.revision,
          }}
        />
      </div>
    </EventFrame>
  );
}
