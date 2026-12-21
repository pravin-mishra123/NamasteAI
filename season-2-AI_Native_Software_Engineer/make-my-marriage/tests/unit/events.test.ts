import { test, expect } from "vitest";
import { eventForm, editDefaults } from "@/features/events/event-form";
import { eventCreate } from "@/lib/contracts/events";
import { eventUrl } from "@/features/events/time";
import {
  calendarUrl,
  scheduleContext,
  eventPath,
} from "@/features/events/calendar-links";

test("calendar navigation round-trips the selected date and encoded filters", () => {
  const url = calendarUrl("2028-02-29", "Music & dance", "UPCOMING");
  const params = Object.fromEntries(
    new URL(eventPath(url, "new"), "https://example.com").searchParams,
  );
  expect(scheduleContext(params)).toMatchObject({
    selected: "2028-02-29",
    backHref: url,
  });
  expect(
    scheduleContext({ ...params, date: "2027-02-29" }).selected,
  ).toBeUndefined();
  expect(
    scheduleContext({ view: "calendar", date: "//example.org" }).backHref,
  ).toBe("/events");
});

test("list creation keeps pagination, filters and remembered date without prefilling it", () => {
  const list = eventUrl("Music & Dance", "UPCOMING", {
    page: 2,
    calendarDate: "2028-02-14",
  });
  const add = new URL(eventPath(list, "new"), "https://example.com");
  expect(add.pathname).toBe("/events/new");
  expect(scheduleContext(Object.fromEntries(add.searchParams))).toMatchObject({
    backHref:
      "/events?q=Music+%26+Dance&status=UPCOMING&page=2&date=2028-02-14",
    selected: undefined,
  });
});

test("schedule and detail links share the same encoded browsing context", () => {
  const filters = ["Music & Dance", "UPCOMING"] as const;
  const search = "?q=Music+%26+Dance&status=UPCOMING&page=2";
  expect(eventUrl(...filters, { page: 2, eventId: "abc" })).toBe(
    "/events/abc" + search,
  );
  expect(eventUrl(...filters, { page: 2 })).toBe("/events" + search);
  expect(eventUrl("", "", { eventId: "abc" })).toBe("/events/abc");
  expect(eventUrl("", "")).toBe("/events");
});

const input = {
  name: " Haldi ",
  date: "2028-02-12",
  start: "01:30",
  end: "",
  location: { venueName: "Garden", city: "Jaipur" },
};
const overnight = {
  id: "event",
  revision: 0,
  published: false,
  status: "UPCOMING" as const,
  canReactivate: false,
  name: "Reception",
  location: { ...input.location, addressLine1: undefined, mapsUrl: undefined },
  dressCode: undefined,
  description: undefined,
  startsAt: "2028-02-12T18:00:45.123Z",
  endsAt: "2028-02-12T19:00:04.567Z",
};
test("editing an overnight event preserves each unchanged instant independently", () => {
  const zone = "Asia/Kolkata";
  const form = eventForm(zone, overnight);
  const defaults = editDefaults(overnight, zone);
  expect(defaults).toMatchObject({
    date: "2028-02-12",
    start: "23:30",
    endDate: "2028-02-13",
    end: "00:30",
  });
  expect(form.parse({ ...defaults, description: "New note" })).toMatchObject({
    startsAt: overnight.startsAt,
    endsAt: overnight.endsAt,
  });
  expect(form.parse({ ...defaults, end: "01:30" })).toMatchObject({
    startsAt: overnight.startsAt,
    endsAt: "2028-02-12T20:00:00.000Z",
  });
  expect(form.parse({ ...defaults, start: "22:30" }).endsAt).toBe(
    overnight.endsAt,
  );
  expect(form.parse({ ...defaults, end: "" }).endsAt).toBeUndefined();
  expect(form.safeParse({ ...defaults, endDate: "" }).success).toBe(false);
  expect(form.safeParse({ ...defaults, endDate: "2028-02-11" }).success).toBe(
    false,
  );
});
test("unchanged instants within the repeated DST hour need no disambiguation", () => {
  const event = {
    ...overnight,
    startsAt: "2027-11-07T05:45:31.000Z",
    endsAt: "2027-11-07T06:15:32.000Z",
  };
  const zone = "America/New_York";
  const defaults = editDefaults(event, zone);
  expect(
    eventForm(zone, event).parse({ ...defaults, name: "Changed" }),
  ).toMatchObject({ startsAt: event.startsAt, endsAt: event.endsAt });
});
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
