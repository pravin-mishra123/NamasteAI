import { Temporal } from "@js-temporal/polyfill";
import { z } from "zod";
import { eventFields } from "@/lib/contracts/events";

export function eventForm(timezone: string) {
  return z
    .strictObject({
      ...eventFields,
      date: z.iso
        .date("Select an event date.")
        .refine((d) => !d.startsWith("0000"), "Select an event date."),
      start: z.iso.time({ precision: -1, error: "Select a start time." }),
      end: z.union([
        z.literal(""),
        z.iso.time({ precision: -1, error: "Select a valid end time." }),
      ]),
    })
    .transform(({ date, start, end, ...values }, ctx) => {
      function instant(time: string, key: "start" | "end") {
        try {
          return Temporal.PlainDateTime.from(date + "T" + time)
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
      const startsAt = instant(start, "start");
      const endsAt = end ? instant(end, "end") : undefined;
      if (end && end <= start)
        ctx.addIssue({
          code: "custom",
          path: ["end"],
          message: "End time must be after start time.",
        });
      return { ...values, startsAt, endsAt };
    });
}
