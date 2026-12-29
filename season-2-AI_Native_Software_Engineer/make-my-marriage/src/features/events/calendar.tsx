"use client";
import Link from "next/link";
import { CoordinatorLabel, type Directory } from "./coordinator";
import Image from "next/image";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Dialog } from "radix-ui";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Globe,
  Clock,
  MapPin,
  Shirt,
  X,
  Plus,
  SearchX,
  CircleCheck,
  CircleX,
} from "lucide-react";
import type { MonthData } from "@/server/modules/events/calendar";
import { ScheduleHeader } from "./schedule-header";
import { EventActions } from "./actions";
import { EventSuccess } from "./success";
import { Filters } from "./filters";
import { eventTimes, zoneLabel, statusLabels } from "./time";
import { calendarUrl, eventPath } from "./calendar-links";
import styles from "./events.module.css";
import ui from "./calendar.module.css";

function label(
  date: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: "full" },
) {
  return new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", {
    ...options,
    timeZone: "UTC",
  });
}
type Props = Directory & {
  data: MonthData;
  initial: string;
  query: string;
  status: string;
  timezone: string;
  revision: number;
};
export function Calendar({
  current,
  coordinators,
  data,
  initial,
  query,
  status,
  timezone,
  revision,
}: Props) {
  const [open, setOpen] = useState(false);
  const selected = useSearchParams().get("date");
  const date = selected?.startsWith(data.month + "-") ? selected : initial;
  const url = (day: string) => calendarUrl(day, query, status);
  const backHref = url(date);
  const addHref = eventPath(backHref, "new");
  const byDay = new Map<string, MonthData["events"]>();
  for (const entry of data.events) {
    const group = byDay.get(entry.date);
    if (group) group.push(entry);
    else byDay.set(entry.date, [entry]);
  }
  const events = byDay.get(date) ?? [];
  const noMatch = !data.events.length && data.hasEvents;
  const dayFilteredOut = !events.length && data.datesWithEvents.includes(date);
  const month = label(date, { month: "long", year: "numeric" });
  const zone = (
    <span className={ui.zone}>
      <Globe size={15} />
      All times are in {zoneLabel(timezone)}
    </span>
  );
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
  });
  function select(day: string) {
    window.history.replaceState(null, "", url(day));
    setOpen(true);
  }
  const add = (
    <Link className={styles.primary} href={addHref}>
      <Plus size={17} />
      Add Event
    </Link>
  );
  const agenda = events.map((event) => {
    const { range } = eventTimes(event, timezone);
    const href = eventPath(backHref, event.id);
    return (
      <article key={event.id} className={ui.item}>
        <div>
          <h3>
            <Link href={href}>{event.name}</Link>
          </h3>
          <span className={styles.badge} data-status={event.status}>
            {statusLabels[event.status]}
          </span>
          <EventActions
            event={event}
            revision={revision}
            timezone={timezone}
            backHref={backHref}
          />
        </div>
        <p>
          <Clock />
          {range}
        </p>
        <p>
          <MapPin />
          {event.location.venueName}, {event.location.city}
        </p>
        <p>
          <CoordinatorLabel
            id={event.coordinatorId}
            current={current}
            coordinators={coordinators}
          />
        </p>
        {event.dressCode && (
          <p>
            <Shirt />
            Dress Code: {event.dressCode}
          </p>
        )}
        <Link href={href}>View Details</Link>
      </article>
    );
  });
  const emptyDay = (
    <div className={ui.empty}>
      <CalendarDays size={38} />
      <h3>{dayFilteredOut ? "No matching events" : "No events scheduled"}</h3>
      {dayFilteredOut ? (
        <>
          <button
            className="text-primary underline"
            form="reset-event-filters"
            type="submit"
          >
            Clear filters
          </button>
          {add}
        </>
      ) : (
        <>
          <p>Plan a ceremony or celebration for this day.</p>
          {add}
          <small>Prefills {label(date, { dateStyle: "medium" })}</small>
        </>
      )}
    </div>
  );
  return (
    <>
      <ScheduleHeader
        calendar
        addHref={addHref}
        date={date}
        query={query}
        status={status}
      />
      <Filters query={query} status={status} date={date} />
      {noMatch && (
        <section className={ui.notice}>
          <SearchX />
          <div>
            <strong>No matching events</strong>
            <p>Try a different search or clear your filters.</p>
          </div>
          <button form="reset-event-filters" type="submit">
            Clear filters
          </button>
        </section>
      )}
      <section className={ui.calendar} aria-label="Monthly calendar">
        <div className={ui.toolbar}>
          <h2 aria-live="polite">{month}</h2>
          {data.previous && (
            <Link
              aria-label="Previous month"
              scroll={false}
              href={url(data.previous)}
            >
              <ChevronLeft />
            </Link>
          )}
          {data.next && (
            <Link aria-label="Next month" scroll={false} href={url(data.next)}>
              <ChevronRight />
            </Link>
          )}
          <Link scroll={false} href={url(data.today)}>
            Today
          </Link>
        </div>
        <div className={ui.grid}>
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <div className={ui.weekday} key={day}>
              {day[0]}
              <span>{day.slice(1)}</span>
            </div>
          ))}
          {data.days.map((day) => {
            const number = Number(day.slice(-2));
            if (!day.startsWith(data.month + "-"))
              return (
                <div key={day} className={ui.outside} aria-hidden>
                  {number}
                </div>
              );
            const entries = byDay.get(day) ?? [];
            const today = day === data.today;
            return (
              <button
                type="button"
                key={day}
                className={ui.cell}
                aria-pressed={day === date}
                aria-current={today ? "date" : undefined}
                aria-haspopup="dialog"
                aria-label={
                  label(day) +
                  ", " +
                  entries.length +
                  (entries.length === 1 ? " event" : " events")
                }
                onClick={() => select(day)}
              >
                <span className={ui.number}>{number}</span>
                {today && <span className={ui.today}>Today</span>}
                <span className={ui.chips}>
                  {entries.slice(0, 2).map((event) => {
                    const title =
                      time.format(new Date(event.startsAt)) + " " + event.name;
                    return (
                      <span
                        className={ui.chip}
                        key={event.id}
                        data-status={event.status}
                        title={title + " (" + statusLabels[event.status] + ")"}
                      >
                        {event.status === "COMPLETED" && (
                          <CircleCheck size={13} />
                        )}
                        {event.status === "CANCELLED" && <CircleX size={13} />}
                        <span>{title}</span>
                      </span>
                    );
                  })}
                  {entries.length > 2 && (
                    <span className={ui.more}>+{entries.length - 2} more</span>
                  )}
                </span>
                <span className={ui.dots}>
                  {entries.slice(0, 3).map((event) => (
                    <i key={event.id} data-status={event.status} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <footer className={ui.legend}>
          {Object.entries(statusLabels).map(([value, text]) => (
            <span key={value}>
              <i data-status={value} />
              {text}
            </span>
          ))}
          {zone}
        </footer>
      </section>
      {!data.hasEvents && (
        <section className={ui.emptyMonth}>
          <Image
            src="/events-calendar.jpg"
            alt=""
            width={88}
            height={88}
            unoptimized
          />
          <div>
            <h2>No events this month</h2>
            <p>
              There are no wedding events scheduled for{" "}
              {label(date, { month: "long" })}.
            </p>
          </div>
          <Link href={url(data.today)}>Go to Today</Link>
          {add}
        </section>
      )}
      {data.events.length > 0 && (
        <section className={ui.mobile}>
          <button onClick={() => setOpen(true)}>
            <strong>{label(date)}</strong>
            <ChevronRight size={18} />
          </button>
          {events.length ? agenda : emptyDay}
        </section>
      )}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className={ui.overlay} />
          <Dialog.Content
            className={ui.drawer}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              document
                .querySelector<HTMLButtonElement>(
                  "button[aria-pressed=true][aria-haspopup=dialog]",
                )
                ?.focus({ preventScroll: true });
            }}
          >
            <Dialog.Close className={ui.close} aria-label="Close">
              <X size={20} />
            </Dialog.Close>
            <Dialog.Title>{label(date)}</Dialog.Title>
            <Dialog.Description>
              {events.length} {query || status ? "matching" : "scheduled"}{" "}
              {events.length === 1 ? "event" : "events"}
            </Dialog.Description>
            {events.length ? (
              <>
                <div className={ui.add}>
                  {add}
                  <small>Prefills {label(date, { dateStyle: "medium" })}</small>
                </div>
                {agenda}
                {zone}
              </>
            ) : (
              <>
                {emptyDay}
                <Dialog.Close className="w-full rounded-lg border p-3">
                  Close
                </Dialog.Close>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <EventSuccess />
    </>
  );
}
