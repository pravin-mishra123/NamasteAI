"use client";
import { useRef } from "react";
import { Tooltip } from "radix-ui";
import { useSidebar } from "./sidebar";
import {
  LayoutDashboard,
  CalendarDays,
  ListChecks,
  Wallet,
  Store,
  Users,
  Mail,
  ClipboardCheck,
  Bell,
  Globe,
  Images,
  QrCode,
  Video,
  Contact,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Search,
  Plus,
} from "lucide-react";
import type { PublicUser } from "@/lib/contracts/auth";
import { Logout } from "@/features/auth/logout";
import { Brand } from "@/components/brand";
import styles from "./overview.module.css";

const links = [
  [LayoutDashboard, "Overview"],
  [CalendarDays, "Events"],
  [ListChecks, "Tasks & Checklist"],
  [Wallet, "Expenses"],
  [Store, "Vendors"],
  [Users, "Guests"],
  [Mail, "Invitations"],
  [ClipboardCheck, "RSVP & Attendance"],
  [Bell, "Reminders"],
  [Globe, "Wedding Website"],
  [Images, "Photo Gallery"],
  [QrCode, "QR Codes"],
  [Video, "Live Streaming"],
  [Contact, "Organizers"],
  [Settings, "Settings"],
] as const;

export function Navigation({
  user,
  name,
  summary,
  events = false,
  tasks = false,
  expenses = false,
  organizers = false,
}: {
  user: PublicUser;
  name: string;
  summary: string;
  events?: boolean;
  tasks?: boolean;
  expenses?: boolean;
  organizers?: boolean;
}) {
  const { collapsed, toggle } = useSidebar();
  const drawer = useRef<HTMLDialogElement>(null);
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();
  const panel = (compact: boolean) => (
    <>
      <div
        className="flex items-center gap-3 border-b px-4 py-5"
        title={compact ? name + " · " + summary : undefined}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary font-serif text-white">
          M
        </span>
        <div className={compact ? "sr-only" : "min-w-0"}>
          <p className={styles.sidebarTitle}>{name}</p>
          <p className="truncate text-xs text-muted-foreground" title={summary}>
            {summary}
          </p>
        </div>
        <button
          type="button"
          className="ml-auto cursor-pointer xl:hidden"
          aria-label="Close navigation"
          onClick={() => drawer.current?.close()}
        >
          <X />
        </button>
      </div>
      <nav
        aria-label="Organizer"
        className="flex-1 space-y-1 px-3 py-4 whitespace-nowrap"
      >
        {links.map(([Icon, label], i) => {
          const enabled = i < 4 || label === "Organizers";
          const item = enabled ? (
            <a
              key={label}
              href={
                label === "Expenses"
                  ? "/expenses"
                  : i === 2
                    ? "/tasks"
                    : label === "Organizers"
                      ? "/organizers"
                      : i === 0
                        ? events || organizers || tasks || expenses
                          ? "/dashboard"
                          : "#overview"
                        : "/events"
              }
              onClick={() => drawer.current?.close()}
              aria-current={
                label ===
                (expenses
                  ? "Expenses"
                  : tasks
                    ? "Tasks & Checklist"
                    : organizers
                      ? "Organizers"
                      : events
                        ? "Events"
                        : "Overview")
                  ? "page"
                  : undefined
              }
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-secondary aria-[current=page]:bg-secondary aria-[current=page]:font-semibold aria-[current=page]:text-primary"
            >
              <Icon size={19} />
              <span className={compact ? "sr-only" : undefined}>{label}</span>
            </a>
          ) : (
            <button
              type="button"
              key={label}
              disabled
              title={compact ? undefined : "Coming soon"}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-muted-foreground opacity-65"
            >
              <Icon size={19} />
              <span className={compact ? "sr-only" : undefined}>{label}</span>
            </button>
          );
          if (!compact) return item;
          return (
            <Tooltip.Root key={label}>
              <Tooltip.Trigger asChild>{item}</Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content
                  side="right"
                  sideOffset={12}
                  className="z-50 rounded-md bg-primary px-3 py-2 text-sm text-white shadow-md"
                >
                  {label}
                  {!enabled && " · Coming soon"}
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          );
        })}
      </nav>
      <div
        className={
          compact
            ? "sr-only"
            : "flex items-center gap-2 border-t p-4 whitespace-nowrap"
        }
      >
        <span className="truncate" title={user.name}>
          {user.name}
        </span>{" "}
        · {user.role === "ADMIN" ? "Admin" : "Manager"}
      </div>
    </>
  );
  return (
    <>
      <aside
        id="organizer-sidebar"
        data-collapsed={collapsed}
        className={`${styles.sidebar} fixed inset-y-0 left-0 hidden flex-col overflow-x-hidden overflow-y-auto border-r bg-white xl:flex`}
      >
        <Tooltip.Provider delayDuration={200}>
          {panel(collapsed)}
        </Tooltip.Provider>
      </aside>
      <dialog
        aria-label="Organizer navigation"
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-72 max-w-[92vw] bg-white text-inherit backdrop:bg-black/35 open:flex open:flex-col"
        ref={drawer}
        onClick={(e) => {
          if (e.clientX > e.currentTarget.getBoundingClientRect().right)
            drawer.current?.close();
        }}
      >
        {panel(false)}
      </dialog>
      <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b bg-white px-4 shadow-xs md:px-8">
        <button
          type="button"
          aria-label="Open navigation"
          className="cursor-pointer xl:hidden"
          onClick={() => drawer.current?.showModal()}
        >
          <Menu size={22} />
        </button>
        <button
          type="button"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          aria-controls="organizer-sidebar"
          className="-ml-2 hidden size-10 shrink-0 cursor-pointer place-items-center rounded-lg text-primary hover:bg-secondary xl:grid"
          onClick={toggle}
        >
          {collapsed ? (
            <PanelLeftOpen size={20} />
          ) : (
            <PanelLeftClose size={20} />
          )}
        </button>
        <Brand href="/" className={styles.brand} />
        <div
          className="ml-5 hidden min-w-0 flex-1 items-center gap-2 rounded-lg bg-[#f5f3f0] px-3 py-2.5 text-muted-foreground opacity-70 lg:flex"
          aria-disabled="true"
        >
          <Search size={17} />
          <span className="truncate">Search guests, events, vendors...</span>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <button
            type="button"
            className="hidden text-primary md:block"
            disabled
          >
            Preview Wedding Website
          </button>
          <button
            type="button"
            className="hidden items-center gap-1 rounded-lg bg-primary px-3 py-2 text-white md:flex"
            disabled
          >
            <Plus size={16} />
            Quick Add
          </button>
          <span className="hidden size-8 place-items-center rounded-full bg-secondary text-xs font-semibold text-primary min-[390px]:grid">
            {initials}
          </span>
          <Logout
            accountId={user.id}
            weddingId={user.weddingId}
            role={user.role}
          />
        </div>
      </header>
    </>
  );
}
