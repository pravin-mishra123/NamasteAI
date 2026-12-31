import Link from "next/link";
import controls from "@/components/ui/switcher.module.css";
import { CalendarDays, List, Plus } from "lucide-react";
import { eventUrl } from "./time";
import { calendarUrl } from "./calendar-links";
import styles from "./events.module.css";
import ui from "./calendar.module.css";

export function ScheduleHeader({
  addHref,
  date,
  query,
  status,
  calendar = false,
  showAdd = true,
}: {
  addHref: string;
  date: string;
  query: string;
  status: string;
  calendar?: boolean;
  showAdd?: boolean;
}) {
  const calendarHref = calendarUrl(date, query, status);
  return (
    <div className={ui.header}>
      <div>
        <h1>Wedding Events</h1>
        <p className="mt-1 text-muted-foreground">
          Plan and coordinate every ceremony, venue, and schedule.
        </p>
      </div>
      <nav aria-label="Schedule view" className={controls.switcher}>
        <Link
          href={eventUrl(query, status, {
            calendarDate: calendar ? date : undefined,
          })}
          aria-current={!calendar ? "page" : undefined}
        >
          <List size={17} />
          List View
        </Link>
        <Link href={calendarHref} aria-current={calendar ? "page" : undefined}>
          <CalendarDays size={17} />
          Calendar View
        </Link>
      </nav>
      {showAdd && (
        <Link className={styles.primary} href={addHref}>
          <Plus size={18} />
          Add Event
        </Link>
      )}
    </div>
  );
}
