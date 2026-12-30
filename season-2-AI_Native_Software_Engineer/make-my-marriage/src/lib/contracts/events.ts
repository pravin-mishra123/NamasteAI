import { z } from "zod";
import type { Member } from "./organizers";

export type Coordinator = Pick<Member, "id" | "name" | "role" | "isCreator">;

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
export const coverLimit = 10 * 1024 * 1024;
export const coverTypes = ["image/jpeg", "image/png", "image/webp"];
const objectId = z
  .string()
  .regex(/^[a-f0-9]{24}$/i)
  .toLowerCase();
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
const coverPosition = z.number().int().min(0).max(100);
export const eventCreate = z
  .strictObject({
    ...eventFields,
    coordinatorId: objectId.optional(),
    coverMediaId: objectId.optional(),
    coverPosition: coverPosition.optional(),
    startsAt: instant,
    endsAt: instant.optional(),
  })
  .refine((v) => v.coverPosition === undefined || !!v.coverMediaId)
  .refine(
    (value) =>
      !value.endsAt || Date.parse(value.endsAt) > Date.parse(value.startsAt),
    { path: ["endsAt"], message: "End time must be after start time." },
  );
export type EventInput = z.output<typeof eventCreate>;
export type EventData = EventInput & {
  id: string;
  revision: number;
  status: "UPCOMING" | "COMPLETED" | "CANCELLED";
  canReactivate: boolean;
  published: boolean;
};
const positive = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number);
export const eventQuery = z.strictObject({
  q: z.string().trim().max(200).optional(),
  status: z.enum(["UPCOMING", "COMPLETED", "CANCELLED"]).optional(),
  page: positive.pipe(z.number().max(1000000)).default(1),
  limit: positive.pipe(z.number().max(100)).default(20),
});
export type EventQuery = z.output<typeof eventQuery>;
export function eventTag(
  event: Pick<EventData, "id" | "revision">,
  weddingRevision: number,
) {
  return '"' + event.id + "-" + event.revision + "-" + weddingRevision + '"';
}
const location = eventFields.location.shape;
export const eventPatch = z.union([
  z.strictObject({ published: z.boolean() }),
  z.strictObject({ status: z.enum(["CANCELLED", "UPCOMING"]) }),
  z
    .strictObject({
      name: eventFields.name,
      coordinatorId: objectId.nullable(),
      coverMediaId: objectId.nullable(),
      coverPosition: coverPosition.nullable(),
      startsAt: instant,
      endsAt: instant.nullable(),
      description: eventFields.description.nullable(),
      dressCode: eventFields.dressCode.nullable(),
      location: z
        .strictObject({
          ...location,
          addressLine1: location.addressLine1.nullable(),
          mapsUrl: location.mapsUrl.nullable(),
        })
        .partial()
        .refine((v) => Object.keys(v).length > 0),
    })
    .partial()
    .refine((v) => Object.keys(v).length > 0),
]);
export type EventPatch = z.output<typeof eventPatch>;
