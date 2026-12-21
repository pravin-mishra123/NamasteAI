import "server-only";
import { Temporal } from "@js-temporal/polyfill";
import type { WeddingData } from "@/lib/contracts/wedding";
import type { EventQuery } from "@/lib/contracts/events";
import { WeddingEvent } from "./model";
import { eventFilter, publicEvent, clock } from "./schedule";

export async function calendarMonth(
  wedding: WeddingData,
  date: string,
  query: EventQuery,
) {
  const zone = wedding.timezone;
  const first = Temporal.PlainDate.from(date).with({ day: 1 });
  const next = first.add({ months: 1 });
  const midnight = (d: Temporal.PlainDate) =>
    new Date(d.toZonedDateTime(zone).epochMilliseconds);
  const at = clock(zone);
  const startsAt = { $gte: midnight(first), $lt: midnight(next) };
  // Fetch the month independently of the paginated list.
  const records = await WeddingEvent.find({
    ...eventFilter(wedding.id, query, at),
    startsAt,
  })
    .sort({ startsAt: 1, _id: 1 })
    .lean();
  const localDate = (d: Date) =>
    Temporal.Instant.fromEpochMilliseconds(d.getTime())
      .toZonedDateTimeISO(zone)
      .toPlainDate()
      .toString();
  const events = records.map((record) => ({
    ...publicEvent(record, zone, at),
    date: localDate(record.startsAt),
  }));
  // A filtered month needs only start dates to distinguish hidden events from empty days.
  const datesWithEvents = new Set(events.map((event) => event.date));
  if (query.q || query.status) {
    const starts = await WeddingEvent.distinct("startsAt", {
      weddingId: wedding.id,
      startsAt,
    });
    for (const start of starts) datesWithEvents.add(localDate(start));
  }
  const start = first.subtract({ days: first.dayOfWeek % 7 });
  const cells = Math.ceil(((first.dayOfWeek % 7) + first.daysInMonth) / 7) * 7;
  return {
    events,
    datesWithEvents: [...datesWithEvents],
    hasEvents: datesWithEvents.size > 0,
    today: localDate(at.now),
    month: first.toString().slice(0, 7),
    previous:
      first.year === 1 && first.month === 1
        ? null
        : first.subtract({ months: 1 }).toString(),
    next: next.year > 9999 ? null : next.toString(),
    days: Array.from({ length: cells }, (_, i) =>
      start.add({ days: i }).toString(),
    ),
  };
}
export type MonthData = Awaited<ReturnType<typeof calendarMonth>>;
