import Link from "next/link";
import Image from "next/image";
import {
  Clock,
  Plus,
  MapPin,
  Shirt,
  Globe,
  SearchX,
  CircleCheck,
  CircleX,
} from "lucide-react";
import type { EventData } from "@/lib/contracts/events";
import { zoneLabel } from "./time";
import { EventSuccess } from "./success";
import styles from "./events.module.css";

import { EventActions } from "./actions";
import { Filters } from "./filters";
import { ScheduleHeader } from "./schedule-header";
import { eventPath } from "./calendar-links";
import { eventUrl, statusLabels } from "./time";
import { CoordinatorLabel, type Directory } from "./coordinator";
import { Cover, Publication } from "./cover";
type Props = Directory & {
  weddingDate: string;
  calendarDate?: string;
  events: EventData[];
  pagination: { page: number; total: number; totalPages: number };
  timezone: string;
  revision: number;
  query: string;
  status: string;
};
export function Schedule({
  current,
  coordinators,
  weddingDate,
  calendarDate,
  events,
  pagination: { page, total, totalPages },
  timezone,
  revision,
  query,
  status,
}: Props) {
  const backHref = eventUrl(query, status, { page, calendarDate });
  const addHref = eventPath(backHref, "new");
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
      <ScheduleHeader
        addHref={addHref}
        date={calendarDate ?? weddingDate}
        query={query}
        status={status}
        showAdd={!!(total || query || status)}
      />
      {!total && !query && !status ? (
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
          <Link className={styles.primary} href={addHref}>
            <Plus size={18} />
            Create Your First Event
          </Link>
          <p className="mt-4 text-xs text-muted-foreground">
            You can add more events anytime.
          </p>
        </section>
      ) : (
        <>
          <Filters query={query} status={status} listDate={calendarDate} />
          <div className={styles.summary}>
            <strong>
              Showing {events.length} of {total}{" "}
              {total === 1 ? "event" : "events"}
            </strong>
            <span className="flex items-center gap-2 text-muted-foreground">
              <Globe size={15} />
              All times are in {zoneLabel(timezone)}
            </span>
          </div>
          {!total && (
            <section className={styles.empty}>
              <SearchX size={42} className="mb-4 text-primary" />
              <h2>No events found</h2>
              <p className="my-3 text-muted-foreground">
                Try a different search or clear your filters.
              </p>
              <button
                form="reset-event-filters"
                type="submit"
                className={styles.primary}
              >
                Clear filters
              </button>
            </section>
          )}
          <section aria-label="Wedding events list" className="grid gap-4">
            {events.map((event) => {
              const start = new Date(event.startsAt),
                end = event.endsAt ? new Date(event.endsAt) : null;
              const { location } = event;
              const detailsUrl = eventUrl(query, status, {
                page,
                eventId: event.id,
                calendarDate,
              });
              return (
                <article className={styles.coverCard} key={event.id}>
                  <Cover
                    id={event.coverMediaId}
                    position={event.coverPosition}
                    className={styles.thumbnail}
                  />
                  <div className={styles.card}>
                    <div className={styles.date} aria-hidden="true">
                      {month.format(start)}
                      <b>{day.format(start)}</b>
                    </div>
                    <h2>
                      <Link href={detailsUrl}>{event.name}</Link>
                    </h2>
                    <div className={styles.states}>
                      <span className={styles.badge} data-status={event.status}>
                        {event.status === "COMPLETED" && (
                          <CircleCheck size={14} />
                        )}
                        {event.status === "CANCELLED" && <CircleX size={14} />}
                        {statusLabels[event.status]}
                      </span>
                      <Publication published={event.published} />
                    </div>
                    <Link className={styles.view} href={detailsUrl}>
                      View Details
                    </Link>
                    <div className={styles.options}>
                      <EventActions
                        backHref={backHref}
                        event={event}
                        revision={revision}
                        timezone={timezone}
                      />
                    </div>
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
                        <span>
                          <CoordinatorLabel
                            id={event.coordinatorId}
                            current={current}
                            coordinators={coordinators}
                          />
                        </span>
                        {event.dressCode && (
                          <span>
                            <Shirt />
                            Dress Code: {event.dressCode}
                          </span>
                        )}
                      </div>
                      {event.description && (
                        <p className="mt-2 line-clamp-2 text-[13px]">
                          {event.description}
                        </p>
                      )}
                    </div>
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
                  href={eventUrl(query, status, {
                    page: page - 1,
                    calendarDate,
                  })}
                >
                  Previous
                </a>
              )}
              Page {page} of {totalPages}
              {page < totalPages && (
                <a
                  className="text-primary underline"
                  href={eventUrl(query, status, {
                    page: page + 1,
                    calendarDate,
                  })}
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
