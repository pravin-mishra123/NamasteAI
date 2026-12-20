import Image from "next/image";
import { Clock, MapPin, Shirt, Plus, Globe } from "lucide-react";
import type { EventData } from "@/lib/contracts/events";
import { zoneLabel } from "./time";
import { EventSuccess } from "./success";
import styles from "./events.module.css";

const labels = {
  UPCOMING: "Upcoming",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
type Props = {
  events: EventData[];
  pagination: { page: number; total: number; totalPages: number };
  timezone: string;
};
export function Schedule({
  events,
  pagination: { page, total, totalPages },
  timezone,
}: Props) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { ...options, timeZone: timezone });
  const date = format({ dateStyle: "long" }),
    month = format({ month: "short" }),
    day = format({ day: "numeric" });
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  });
  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1>Wedding Events</h1>
          <p className="mt-1 text-muted-foreground">
            Plan and coordinate every ceremony, venue, and schedule.
          </p>
        </div>
        {total > 0 && (
          <a href="/events/new" className={styles.primary}>
            <Plus size={18} />
            Add Event
          </a>
        )}
      </div>
      {!total ? (
        <section className={styles.empty}>
          <Image
            src="/events-calendar.jpg"
            unoptimized
            alt=""
            width={180}
            height={180}
            className="mb-6 size-36 object-contain sm:size-45"
          />
          <h2>Let’s plan your first event</h2>
          <p className="mt-3 mb-6 max-w-md leading-relaxed text-muted-foreground">
            From Mehendi to Reception, bring your wedding celebrations together
            in one beautiful schedule.
          </p>
          <a className={styles.primary} href="/events/new">
            <Plus size={18} />
            Create Your First Event
          </a>
          <p className="mt-4 text-xs text-muted-foreground">
            You can add more events anytime.
          </p>
        </section>
      ) : (
        <>
          <div className={styles.summary}>
            <strong>
              {total} {total === 1 ? "event" : "events"} scheduled
            </strong>
            <span className="flex items-center gap-2 text-muted-foreground">
              <Globe size={15} />
              All times are in {zoneLabel(timezone)}
            </span>
          </div>
          <section aria-label="Wedding events list" className="grid gap-4">
            {events.map((event) => {
              const start = new Date(event.startsAt),
                end = event.endsAt ? new Date(event.endsAt) : null;
              const { location } = event;
              return (
                <article className={styles.card} key={event.id}>
                  <div className={styles.date} aria-hidden="true">
                    {month.format(start)}
                    <b>{day.format(start)}</b>
                  </div>
                  <h2>{event.name}</h2>
                  <span className={styles.badge} data-status={event.status}>
                    {labels[event.status]}
                  </span>
                  <div className={styles.details}>
                    <div className={styles.meta}>
                      <span>
                        <Clock />
                        <span>
                          <time dateTime={event.startsAt}>
                            {date.format(start)} · {time.format(start)}
                          </time>
                          {end && (
                            <time dateTime={event.endsAt}>
                              {" "}
                              –{" "}
                              {date.format(end) !== date.format(start) &&
                                date.format(end) + " · "}
                              {time.format(end)}
                            </time>
                          )}
                        </span>
                      </span>
                      <span>
                        <MapPin />
                        <span>
                          {location.venueName}, {location.city}
                          {location.addressLine1 &&
                            " · " + location.addressLine1}
                          {location.mapsUrl && (
                            <>
                              {" "}
                              ·{" "}
                              <a
                                className="text-primary underline"
                                href={location.mapsUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                View map
                              </a>
                            </>
                          )}
                        </span>
                      </span>
                      {event.dressCode && (
                        <span>
                          <Shirt />
                          Dress Code: {event.dressCode}
                        </span>
                      )}
                    </div>
                    {event.description && (
                      <p className="mt-2 text-[13px] whitespace-pre-line">
                        {event.description}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
          {totalPages > 1 && (
            <nav
              className="mt-6 flex justify-center gap-5"
              aria-label="Event pages"
            >
              {page > 1 && (
                <a
                  className="text-primary underline"
                  href={"/events?page=" + (page - 1)}
                >
                  Previous
                </a>
              )}
              Page {page} of {totalPages}
              {page < totalPages && (
                <a
                  className="text-primary underline"
                  href={"/events?page=" + (page + 1)}
                >
                  Next
                </a>
              )}
            </nav>
          )}
        </>
      )}
      <EventSuccess />
    </>
  );
}
