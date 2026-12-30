import Link from "next/link";
import { Cover, Publication } from "./cover";
import { Identity, type Directory } from "./coordinator";
import { UserRound, UserRoundPlus, ArrowLeftRight } from "lucide-react";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  MapPin,
  Pencil,
  NotebookText,
  Shirt,
  ExternalLink,
  CircleX,
} from "lucide-react";
import type { EventData } from "@/lib/contracts/events";
import { zoneLabel, eventTimes, statusLabels } from "./time";
import { EventActions } from "./actions";
import { eventPath } from "./calendar-links";
import { EventSuccess } from "./success";
import styles from "./events.module.css";
import ui from "./manage.module.css";

export function Details({
  coordinators,
  current,
  backHref,
  event,
  timezone,
  revision,
}: Directory & {
  backHref: string;
  event: EventData;
  timezone: string;
  revision: number;
}) {
  const { location, name, status, description, dressCode } = event;
  const person = coordinators.find((m) => m.id === event.coordinatorId);
  const { day, month, fullDate, range, startTime, endTime, duration } =
    eventTimes(event, timezone);
  const badge = (
    <span className={styles.badge} data-status={status}>
      {statusLabels[status]}
    </span>
  );
  return (
    <div className={ui.details}>
      <Link
        className="mb-5 inline-flex items-center gap-2 font-medium text-primary hover:underline"
        href={backHref}
      >
        <ArrowLeft size={16} />
        Back to Events
      </Link>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1>{name}</h1>
            {badge}
            <Publication published={event.published} />
          </div>
          {description && (
            <p className="mt-1 line-clamp-1 text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {status === "UPCOMING" && (
            <a
              className={styles.primary}
              href={eventPath(backHref, event.id + "/edit")}
            >
              <Pencil size={16} />
              Edit Event
            </a>
          )}
          <EventActions
            backHref={backHref}
            details
            event={event}
            timezone={timezone}
            revision={revision}
          />
        </div>
      </div>
      {status === "CANCELLED" && (
        <p className="mb-5 flex items-center gap-3 rounded-xl bg-red-50 p-4 text-destructive">
          <CircleX className="shrink-0" />
          {event.canReactivate
            ? "This event is cancelled. Reactivate it from the actions menu before editing or publishing it."
            : "This event was cancelled and its scheduled time has passed."}
        </p>
      )}
      {status === "COMPLETED" && (
        <p className="mb-5 rounded-xl bg-muted p-4 text-muted-foreground">
          This event has ended. Its details are saved for your records and can
          no longer be edited.
        </p>
      )}
      <section className="relative overflow-hidden">
        <Cover
          id={event.coverMediaId}
          position={event.coverPosition}
          className={
            "mb-5 w-full " + (event.coverMediaId ? "aspect-video" : "h-28")
          }
        />
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 h-full w-72 text-primary opacity-10 select-none"
          fill="none"
          viewBox="0 0 280 200"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M260 20C220 20 190 50 190 90C190 130 220 160 260 160"
            stroke="currentColor"
            strokeWidth="1.2"
          ></path>
          <path
            d="M260 45C232 45 210 67 210 95C210 123 232 145 260 145"
            stroke="currentColor"
            strokeWidth="1"
          ></path>
          <circle
            cx="190"
            cy="90"
            r="6"
            stroke="currentColor"
            strokeWidth="1.2"
          ></circle>
          <path
            d="M190 74C194 82 198 86 206 90C198 94 194 98 190 106C186 98 182 94 174 90C182 86 186 82 190 74Z"
            stroke="currentColor"
            strokeWidth="1"
          ></path>
          <path
            d="M235 28C230 36 225 40 218 42C225 44 230 48 235 56C240 48 245 44 252 42C245 40 240 36 235 28Z"
            stroke="currentColor"
            strokeWidth="1"
          ></path>
          <path
            d="M235 134C230 142 225 146 218 148C225 150 230 154 235 162C240 154 245 150 252 148C245 146 240 142 235 134Z"
            stroke="currentColor"
            strokeWidth="1"
          ></path>
          <path
            d="M140 180C155 155 180 145 210 150"
            stroke="currentColor"
            strokeDasharray="3 3"
            strokeWidth="1"
          ></path>
        </svg>
        <div className="relative flex items-center gap-4">
          <div className={styles.date}>
            {month}
            <b>{day}</b>
          </div>
          <h2>{name}</h2>
          <div className="hidden sm:block">{badge}</div>
        </div>
        <div className={ui.facts}>
          <span>
            <CalendarDays />
            {fullDate}
          </span>
          <span>
            <Clock />
            {range}
          </span>
          <span>
            <MapPin />
            {location.venueName}, {location.city}
          </span>
        </div>
      </section>
      <div className="my-6 grid gap-6 lg:grid-cols-2">
        <section>
          <h3>
            <CalendarDays />
            Date &amp; Time
          </h3>
          <dl>
            <dt>Event Date</dt>
            <dd>{fullDate}</dd>
            <dt>Start Time</dt>
            <dd>{startTime}</dd>
            {endTime && (
              <>
                <dt>End Time</dt>
                <dd>{endTime}</dd>
                <dt>Duration</dt>
                <dd>{duration}</dd>
              </>
            )}
            <dt>Time Zone</dt>
            <dd>{zoneLabel(timezone)}</dd>
          </dl>
        </section>
        <section>
          <h3>
            <MapPin />
            Venue &amp; Location
          </h3>
          <dl>
            <dt>Venue Name</dt>
            <dd>{location.venueName}</dd>
            <dt>City / Location</dt>
            <dd>{location.city}</dd>
            {location.addressLine1 && (
              <>
                <dt>Full Address</dt>
                <dd>{location.addressLine1}</dd>
              </>
            )}
          </dl>
          {location.mapsUrl && (
            <a
              className="mt-5 inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-primary hover:bg-secondary"
              href={location.mapsUrl}
              rel="noreferrer"
              target="_blank"
            >
              Open in Google Maps
              <ExternalLink size={15} />
            </a>
          )}
        </section>
      </div>
      {(dressCode || description) && (
        <section>
          <h3>
            <NotebookText />
            Additional Details
          </h3>
          {dressCode && (
            <>
              <h4>Dress Code</h4>
              <span className="inline-flex items-center gap-2 rounded-lg bg-muted px-3 py-2">
                <Shirt size={16} />
                {dressCode}
              </span>
            </>
          )}
          {description && (
            <>
              <h4>Event Description</h4>
              <p className="leading-relaxed whitespace-pre-line">
                {description}
              </p>
            </>
          )}
        </section>
      )}
      <section>
        <h3>
          <UserRound />
          Event Coordinator
        </h3>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            {person ? (
              <Identity person={person} current={current} />
            ) : (
              <span className="text-muted-foreground">
                {event.coordinatorId
                  ? "Coordinator unavailable"
                  : "No coordinator assigned"}
              </span>
            )}
          </div>
          {status === "UPCOMING" && (
            <a
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 font-medium text-primary hover:bg-secondary"
              href={eventPath(backHref, event.id + "/edit") + "#coordinator"}
            >
              {event.coordinatorId ? (
                <>
                  <ArrowLeftRight size={16} />
                  Change Coordinator
                </>
              ) : (
                <>
                  <UserRoundPlus size={16} />
                  Assign Coordinator
                </>
              )}
            </a>
          )}
        </div>
      </section>
      <EventSuccess person={person?.name} eventName={name} />
    </div>
  );
}
