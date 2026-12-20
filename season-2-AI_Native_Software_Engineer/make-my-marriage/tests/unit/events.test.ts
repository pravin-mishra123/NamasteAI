import { test, expect } from "vitest";
import { eventForm } from "@/features/events/event-form";
import { eventCreate } from "@/lib/contracts/events";

const input = {
  name: " Haldi ",
  date: "2028-02-12",
  start: "01:30",
  end: "",
  location: { venueName: "Garden", city: "Jaipur" },
};
test("local times convert to UTC across midnight and optional end times stay empty", () => {
  const result = eventForm("Asia/Kolkata").parse(input);
  expect(result.name).toBe("Haldi");
  expect(result.startsAt).toBe("2028-02-11T20:00:00.000Z");
  expect(result.endsAt).toBeUndefined();
  expect(eventCreate.safeParse(result).success).toBe(true);
});
test("reject invalid dates, same or earlier end, blank venues and non-Maps links", () => {
  const form = eventForm("Asia/Kolkata");
  for (const change of [
    { date: "2028-02-31" },
    { end: "01:30" },
    { end: "00:30" },
    { name: " " },
    { location: { ...input.location, venueName: " " } },
    {
      location: {
        ...input.location,
        mapsUrl: "https://maps.google.com.example.org/map",
      },
    },
  ])
    expect(form.safeParse({ ...input, ...change }).success).toBe(false);
  expect(
    form.safeParse({
      ...input,
      location: { ...input.location, mapsUrl: "https://maps.app.goo.gl/venue" },
    }).success,
  ).toBe(true);
});
test("clock changes in the wedding time zone reject skipped and repeated times", () => {
  const form = eventForm("America/New_York");
  expect(
    form.safeParse({ ...input, date: "2027-03-14", start: "02:30" }).success,
  ).toBe(false);
  expect(form.safeParse({ ...input, date: "2027-11-07" }).success).toBe(false);
  expect(
    form.parse({ ...input, date: "2027-06-01", end: "03:00" }).endsAt,
  ).toBe("2027-06-01T07:00:00.000Z");
});
