import { z } from "zod";
import { eventQuery } from "@/lib/contracts/events";
import { eventUrl } from "./time";

export type BrowseParams = Record<string, string | string[] | undefined>;
export function calendarUrl(date: string, q: string, status: string) {
  const params = new URLSearchParams({ view: "calendar", date });
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  return "/events?" + params;
}

// Only round-trip known schedule fields, never a caller-supplied redirect.
export function scheduleContext(params: BrowseParams) {
  const { q, status, page, view, date } = params;
  const result = eventQuery.safeParse({ q, status: status || undefined, page });
  const validDate = z.iso.date().safeParse(date);
  const calendarDate =
    validDate.success && !validDate.data.startsWith("0000")
      ? validDate.data
      : undefined;
  const selected = view === "calendar" ? calendarDate : undefined;
  const query = result.success ? (result.data.q ?? "") : "";
  const filter = result.success ? (result.data.status ?? "") : "";
  return {
    result,
    selected,
    calendarDate,
    query,
    filter,
    backHref: selected
      ? calendarUrl(selected, query, filter)
      : eventUrl(query, filter, { page: result.data?.page, calendarDate }),
  };
}

export function eventPath(backHref: string, path: string) {
  return "/events/" + path + backHref.slice("/events".length);
}
