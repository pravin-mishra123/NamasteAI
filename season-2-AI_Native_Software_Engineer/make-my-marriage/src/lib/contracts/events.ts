import { z } from "zod";

const required = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, "Enter " + label + ".")
    .max(max, "Use at most " + max + " characters.");
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "Use at most " + max + " characters.")
    .optional()
    .transform((value) => value || undefined);
function mapsLink(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return false;
    const host = url.hostname;
    if (
      host === "maps.app.goo.gl" ||
      host === "maps.google.com" ||
      host === "maps.google.co.in"
    )
      return url.pathname.length > 1 || !!url.search;
    if (host === "goo.gl") return url.pathname.startsWith("/maps/");
    return (
      [
        "google.com",
        "www.google.com",
        "google.co.in",
        "www.google.co.in",
      ].includes(host) && /^\/maps(\/|$)/.test(url.pathname)
    );
  } catch {
    return false;
  }
}
const instant = z.iso
  .datetime({ precision: 3 })
  .or(z.iso.datetime({ precision: 0 }));
export const eventFields = {
  name: required("an event name", 120),
  location: z.strictObject({
    venueName: required("a venue name", 200),
    city: required("a city or location", 200),
    addressLine1: optional(500),
    mapsUrl: optional(2048).refine(
      (value) => !value || mapsLink(value),
      "Enter a valid HTTPS Google Maps link.",
    ),
  }),
  dressCode: optional(200),
  description: optional(2000),
};
export const eventCreate = z
  .strictObject({
    ...eventFields,
    startsAt: instant,
    endsAt: instant.optional(),
  })
  .refine(
    (value) =>
      !value.endsAt || Date.parse(value.endsAt) > Date.parse(value.startsAt),
    { path: ["endsAt"], message: "End time must be after start time." },
  );
export type EventInput = z.output<typeof eventCreate>;
export type EventData = EventInput & {
  id: string;
  status: "UPCOMING" | "COMPLETED" | "CANCELLED";
  published: boolean;
};
const positive = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number);
export const eventQuery = z.strictObject({
  page: positive.pipe(z.number().max(1000000)).default(1),
  limit: positive.pipe(z.number().max(100)).default(20),
});
