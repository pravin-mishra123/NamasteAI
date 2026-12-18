import {
  CalendarDays,
  ChartPie,
  CheckCircle2,
  Circle,
  Globe,
  Images,
  LayoutDashboard,
  LockKeyhole,
  Settings,
  Store,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { events, expenses, tasks } from "./content";

const navigation = [
  ["Overview", LayoutDashboard],
  ["Events", CalendarDays],
  ["Guests", Users],
  ["Tasks", CheckCircle2],
  ["Expenses", Wallet],
  ["Vendors", Store],
  ["Website", Globe],
  ["Gallery", Images],
  ["Settings", Settings],
] as const;

export const metrics = [
  ["Invited households", "240", Users],
  ["Confirmed guests", "386", CheckCircle2],
  ["Recorded expenses", "₹8,40,000", Wallet],
  ["Checklist", "72%", ChartPie],
] as const;

export function Schedule() {
  return (
    <ul>
      {events.map(([title, date, time, venue]) => (
        <li className="row" key={title}>
          <span className="flex w-12 shrink-0 flex-col items-center rounded-lg bg-muted py-2 text-[10px] font-medium uppercase text-primary">
            <strong className="text-base leading-tight">
              {date.slice(0, 2)}
            </strong>
            {date.slice(3)}
          </span>
          <span className="flex-1 font-medium">
            {title}
            <span className="mt-1 block text-xs font-normal text-muted-foreground">
              {venue}
            </span>
          </span>
          <span className="text-xs text-muted-foreground">{time}</span>
        </li>
      ))}
    </ul>
  );
}

export function Assignments() {
  return (
    <ul>
      {tasks.map(([task, name, done]) => (
        <li key={task} className="row">
          {done ? (
            <CheckCircle2
              aria-label="Completed"
              className="size-4 shrink-0 text-primary"
            />
          ) : (
            <Circle
              aria-label="To do"
              className="size-4 shrink-0 text-muted-foreground"
            />
          )}
          <span className="flex-1">{task}</span>
          <span className="chip">{name}</span>
        </li>
      ))}
    </ul>
  );
}

export function Spending() {
  return (
    <ul>
      {expenses.map(([name, price]) => (
        <li className="row" key={name}>
          {name}
          <strong className="font-medium">{price}</strong>
        </li>
      ))}
    </ul>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border bg-white p-3 shadow-xs sm:p-4">
      <dt className="flex items-center justify-between gap-1 text-xs text-muted-foreground">
        <span>{label}</span>
        <Icon
          className="hidden size-4 shrink-0 text-primary sm:block"
          aria-hidden
        />
      </dt>
      <dd className="mt-2 text-xl font-semibold tracking-tight max-[360px]:text-base sm:text-2xl">
        {value}
      </dd>
    </div>
  );
}

export function Workspace() {
  return (
    <section
      id="workspace"
      aria-label="Sample wedding workspace"
      className="wrap mb-16 overflow-hidden rounded-2xl border border-[#d9cbc4] bg-white shadow-[0_18px_64px_-28px_#70423345] sm:mb-24"
    >
      <div className="relative hidden items-center justify-center border-b bg-muted py-2 sm:flex">
        <div className="absolute left-5 flex gap-1.5" aria-hidden>
          {[1, 2, 3].map((i) => (
            <span key={i} className="size-2.5 rounded-full bg-[#d6c6c2]" />
          ))}
        </div>
        <span className="flex items-center gap-2 rounded-md border bg-white px-8 py-1.5 text-xs text-muted-foreground">
          <LockKeyhole aria-hidden className="size-3" />
          app.makemymarriage.com/aarav-and-meera
        </span>
      </div>
      <div className="flex">
        <div
          className="hidden w-[21%] shrink-0 flex-col border-r bg-background p-5 lg:flex"
          aria-hidden
        >
          <p className="display mt-2 text-2xl">Aarav &amp; Meera</p>
          <p className="mt-2 text-xs text-muted-foreground">
            14 Feb 2027 · Jaipur, India
          </p>
          <div className="my-7 space-y-1">
            {navigation.map(([title, Icon], i) => (
              <div
                key={title}
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm ${i === 0 ? "bg-primary text-white" : "text-muted-foreground"}`}
              >
                <Icon className="size-4" />
                {title}
              </div>
            ))}
          </div>
          <span className="mt-auto text-xs text-muted-foreground">
            Sample workspace
          </span>
        </div>
        <div className="min-w-0 flex-1 bg-[#fdfcfb] p-4 sm:p-7">
          <div className="mb-6 flex items-center justify-between gap-2">
            <div>
              <p className="eyebrow mb-2 lg:hidden">Sample workspace</p>
              <h2 className="display text-[1.45rem] sm:text-3xl">
                <span className="lg:hidden">Aarav &amp; Meera</span>
                <span className="hidden lg:inline">Wedding overview</span>
              </h2>
              <p className="mt-2 text-xs text-muted-foreground sm:text-sm">
                <span className="lg:hidden">14 Feb 2027 · Jaipur</span>
                <span className="hidden lg:inline">
                  Everything at a glance for your Jaipur celebration.
                </span>
              </p>
            </div>
            <span className="chip max-[360px]:hidden">60 days to go</span>
          </div>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {metrics.map(([label, value, Icon]) => (
              <Metric key={label} label={label} value={value} icon={Icon} />
            ))}
          </dl>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border bg-white p-4 sm:p-5">
              <h3 className="mb-2 font-semibold">Event timeline</h3>
              <Schedule />
            </div>
            <div className="hidden space-y-4 sm:block">
              <div className="rounded-xl border bg-white p-5">
                <h3 className="font-semibold">Pending RSVPs</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  42 households yet to respond
                </p>
              </div>
              <div className="rounded-xl border bg-white p-5">
                <h3 className="mb-2 font-semibold">Expenses by category</h3>
                <Spending />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
