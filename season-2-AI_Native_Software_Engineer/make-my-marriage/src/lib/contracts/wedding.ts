import { z } from "zod";

export const countries = {
  IN: "India",
  US: "United States",
  GB: "United Kingdom",
  CA: "Canada",
  AE: "United Arab Emirates",
  AU: "Australia",
} as const;

const field = (label: string, max = 120) =>
  z
    .string()
    .trim()
    .min(1, "Enter " + label + ".")
    .max(max, "Use at most " + max + " characters.");
const fields = z.strictObject({
  brideName: field("the bride’s name"),
  groomName: field("the groom’s name"),
  name: z.string().trim().max(260, "Use at most 260 characters.").optional(),
  description: z
    .string()
    .trim()
    .max(1000, "Use at most 1,000 characters.")
    .optional(),
  weddingDate: z.iso
    .date("Choose a valid wedding date.")
    .refine((d) => !d.startsWith("0000"), "Choose a valid wedding date."),
  location: z.strictObject({
    country: z.enum(["IN", "US", "GB", "CA", "AE", "AU"]).optional(),
    state: field("a state or region").optional(),
    city: field("a city or location", 200),
    venueName: field("a venue", 200).optional(),
  }),
  timezone: z
    .string()
    .max(80)
    .refine((zone) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: zone });
        return true;
      } catch {
        return false;
      }
    }, "Choose a valid time zone.")
    .default("Asia/Kolkata"),
});
const locationFields = fields.shape.location.shape;
export const weddingPatch = fields
  .extend({
    location: z
      .strictObject({
        city: locationFields.city.optional(),
        country: locationFields.country.nullable(),
        state: locationFields.state.nullable(),
        venueName: locationFields.venueName.nullable(),
      })
      .refine(
        (location) => Object.keys(location).length > 0,
        "Enter a location change.",
      ),
    name: field("a wedding name", 260),
    timezone: fields.shape.timezone.removeDefault(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Enter wedding details.");
export const weddingSchema = fields.transform(
  ({ name, description, ...input }) => ({
    ...input,
    name: name || input.brideName + " & " + input.groomName,
    ...(description ? { description } : {}),
  }),
);
export type WeddingInput = z.output<typeof weddingSchema>;
// Read the public Location contract independently of the supported form choices.
// z.object strips private or unrecognized fields from the response.
export const storedWedding = z.object({
  name: z.string(),
  brideName: z.string(),
  groomName: z.string(),
  weddingDate: z.string(),
  timezone: z.string(),
  description: z.string().optional(),
  location: z.object({
    city: z.string(),
    state: z.string().optional(),
    country: z.string().optional(),
    venueName: z.string().optional(),
    addressLine1: z.string().optional(),
    addressLine2: z.string().optional(),
    postalCode: z.string().optional(),
    googlePlaceId: z.string().optional(),
    mapsUrl: z.string().optional(),
    geo: z
      .object({ type: z.string(), coordinates: z.array(z.number()) })
      .optional(),
  }),
});
export type WeddingData = z.output<typeof storedWedding> & {
  id: string;
  revision: number;
};
export function weddingTag(wedding: Pick<WeddingData, "id" | "revision">) {
  return '"' + wedding.id + "-" + wedding.revision + '"';
}
