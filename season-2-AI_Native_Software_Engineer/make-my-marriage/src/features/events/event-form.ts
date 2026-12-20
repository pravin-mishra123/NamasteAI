import { Temporal } from "@js-temporal/polyfill";
import { z } from "zod";
import { eventFields } from "@/lib/contracts/events";
import type { EventData } from "@/lib/contracts/events";

export function editDefaults(event: EventData, timezone: string) {
  const local = (value: string) =>
    Temporal.Instant.from(value).toZonedDateTimeISO(timezone);
  const start = local(event.startsAt);
  const date = start.toPlainDate().toString();
  const endDate = event.endsAt && local(event.endsAt).toPlainDate().toString();
  const clock = (value: string) =>
    local(value).toPlainTime().toString({ smallestUnit: "minute" });
  return {
    name: event.name,
    date,
    endDate: endDate && endDate !== date ? endDate : "",
    start: clock(event.startsAt),
    end: event.endsAt ? clock(event.endsAt) : "",
    location: {
      venueName: event.location.venueName,
      city: event.location.city,
      addressLine1: event.location.addressLine1 ?? "",
      mapsUrl: event.location.mapsUrl ?? "",
    },
    dressCode: event.dressCode ?? "",
    description: event.description ?? "",
  };
}

export function eventForm(timezone: string, event?: EventData) {
  const original = event && editDefaults(event, timezone);
  const validDate = z.iso
    .date("Select an event date.")
    .refine((d) => !d.startsWith("0000"), "Select an event date.");
  return z
    .strictObject({
      ...eventFields,
      date: validDate,
      endDate: z.union([validDate, z.literal("")]).optional(),
      start: z.iso.time({ precision: -1, error: "Select a start time." }),
      end: z.union([
        z.literal(""),
        z.iso.time({ precision: -1, error: "Select a valid end time." }),
      ]),
    })
    .transform(({ date, endDate, start, end, ...values }, ctx) => {
      function instant(day: string, time: string, key: "start" | "end") {
        try {
          return Temporal.PlainDateTime.from(day + "T" + time)
            .toZonedDateTime(timezone, { disambiguation: "reject" })
            .toInstant()
            .toString({ smallestUnit: "millisecond" });
        } catch {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message:
              "This time is skipped or repeated by a clock change. Choose another time.",
          });
          return z.NEVER;
        }
      }
      // A minute-only control cannot recreate seconds or a repeated DST hour.
      const startsAt =
        event && original?.date === date && original.start === start
          ? event.startsAt
          : instant(date, start, "start");
      const endDay = endDate || date;
      const endsAt = !end
        ? undefined
        : event &&
            original &&
            original.end === end &&
            (original.endDate || original.date) === endDay
          ? event.endsAt
          : instant(endDay, end, "end");
      if (endsAt && Date.parse(endsAt) <= Date.parse(startsAt))
        ctx.addIssue({
          code: "custom",
          path: [endDay < date ? "endDate" : "end"],
          message:
            endDay < date
              ? "End date cannot be before the event date."
              : "End time must be after start time.",
        });
      return { ...values, startsAt, endsAt };
    });
}
