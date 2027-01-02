import { Temporal } from "@js-temporal/polyfill";
import type { ReportQuery } from "@/lib/contracts/expenses";
type Interval = NonNullable<ReportQuery["interval"]>;
export function dateText(date: string) {
  return new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  });
}
export function dates(today: string) {
  const d = Temporal.PlainDate.from(today);
  return [
    { name: "All Time", start: undefined, end: undefined },
    {
      name: "Last 7 Days",
      start: d.subtract({ days: 6 }).toString(),
      end: today,
    },
    {
      name: "Last 30 Days",
      start: d.subtract({ days: 29 }).toString(),
      end: today,
    },
    {
      name: "This Month",
      start: d.with({ day: 1 }).toString(),
      end: d.with({ day: d.daysInMonth }).toString(),
    },
  ];
}
function first(d: Temporal.PlainDate, interval: Interval) {
  return interval === "monthly"
    ? d.with({ day: 1 })
    : interval === "weekly"
      ? d.subtract({ days: d.dayOfWeek - 1 })
      : d;
}
export function periods(
  days: { id: string; paise: string; count: number }[],
  q: ReportQuery,
) {
  const interval = q.interval ?? "monthly";
  const map = new Map<string, { amount: bigint; count: number }>();
  for (const day of days) {
    const id = first(Temporal.PlainDate.from(day.id), interval).toString();
    const row = map.get(id) ?? { amount: BigInt(0), count: 0 };
    row.amount += BigInt(day.paise);
    row.count += day.count;
    map.set(id, row);
  }
  const keys = [...map.keys()].sort();
  const start = first(Temporal.PlainDate.from(q.start ?? keys[0]), interval);
  const end = first(
    Temporal.PlainDate.from(q.end ?? keys[keys.length - 1]),
    interval,
  );
  const unit =
    interval === "monthly"
      ? "months"
      : interval === "weekly"
        ? "weeks"
        : "days";
  const length = start.until(end, { largestUnit: unit })[unit] + 1;
  // Build only the visible window, even for very widely separated dates.
  function at(index: number) {
    const d = start.add({ [unit]: index });
    const id = d.toString();
    const last = d
      .add({ [unit]: 1 })
      .subtract({ days: 1 })
      .toString();
    const row = map.get(id);
    const lower = id.startsWith("-") ? "0000-01-01" : id;
    const upper = last.startsWith("+") ? "9999-12-31" : last;
    const from = q.start && lower < q.start ? q.start : lower;
    const to = q.end && upper > q.end ? q.end : upper;
    return {
      start: from,
      end: to,
      label:
        interval === "monthly"
          ? d.toLocaleString("en-GB", { month: "short", year: "numeric" })
          : dateText(from),
      count: row?.count ?? 0,
      paise: String(row?.amount ?? 0),
    };
  }
  return { length, at };
}
