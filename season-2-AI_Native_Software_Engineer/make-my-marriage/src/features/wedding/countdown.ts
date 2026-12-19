export function countdown(date: string, timezone: string, now = new Date()) {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  // Both values are calendar dates. Ignore changes in UTC offset between them.
  const days = (Date.parse(date) - Date.parse(today)) / 86400000;
  if (days === 0) return "Today is your wedding day!";
  const unit = Math.abs(days) === 1 ? "day" : "days";
  return days > 0
    ? days + " " + unit + " to go"
    : Math.abs(days) + " " + unit + " since your wedding";
}
