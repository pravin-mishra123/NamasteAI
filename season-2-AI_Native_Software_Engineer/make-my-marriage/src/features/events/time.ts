import type { EventData } from "@/lib/contracts/events";
export function zoneLabel(zone: string) {
  const names: Record<string, string> = {
    "Asia/Kolkata": "India Standard Time (IST)",
    "Asia/Dubai": "Gulf Standard Time (GST)",
    "America/New_York": "Eastern Time (New York)",
    "Europe/London": "United Kingdom time (London)",
  };
  return names[zone] ?? zone.replaceAll("_", " ");
}
export const statusLabels = {
  UPCOMING: "Upcoming",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
export function eventUrl(
  q: string,
  status: string,
  {
    page = 1,
    eventId,
    calendarDate,
  }: { page?: number; eventId?: string; calendarDate?: string } = {},
) {
  const path = eventId ? "/events/" + encodeURIComponent(eventId) : "/events";
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  if (calendarDate) params.set("date", calendarDate);
  return params.size ? path + "?" + params : path;
}
export function eventTimes(event: EventData, timeZone: string) {
  const start = new Date(event.startsAt),
    end = event.endsAt ? new Date(event.endsAt) : undefined;
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    date.toLocaleDateString("en-GB", { timeZone, ...options });
  const clock = (date: Date) =>
    date.toLocaleTimeString("en-US", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
    });
  const minutes = end
    ? Math.round((end.getTime() - start.getTime()) / 60000)
    : 0;
  const hours = Math.floor(minutes / 60);
  const duration = [
    hours ? hours + (hours === 1 ? " hour" : " hours") : "",
    minutes % 60 ? (minutes % 60) + " min" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const date = format(start, { dateStyle: "long" });
  const endTime = end
    ? (date === format(end, { dateStyle: "long" })
        ? ""
        : format(end, { dateStyle: "medium" }) + " · ") + clock(end)
    : "";
  return {
    date,
    fullDate: format(start, { dateStyle: "full" }),
    day: format(start, { day: "numeric" }),
    month: format(start, { month: "short" }),
    startTime: clock(start),
    endTime,
    duration,
    range: clock(start) + (endTime ? " – " + endTime : ""),
  };
}
