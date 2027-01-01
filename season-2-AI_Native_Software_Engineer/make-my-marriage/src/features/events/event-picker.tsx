"use client";
import { useEffect, useState } from "react";
import { Dialog, Popover } from "radix-ui";
import { Check, CalendarDays, ChevronDown, X } from "lucide-react";
import { subscribeToSessionChanges } from "../auth/session-sync";
import { unavailable } from "@/lib/contracts/tasks";
import ui from "./events.module.css";

type Choice = { id: string; name: string; startsAt: string };
export function EventPicker({
  timezone,
  expense = false,
  original,
  value,
  change,
  invalid,
  onMissing,
}: {
  timezone: string;
  expense?: boolean;
  original?: { id: string; name: string };
  value: string;
  change: (id: string) => void;
  invalid: boolean;
  onMissing: (flag: boolean) => void;
}) {
  const [items, setItems] = useState<Choice[]>();
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  const [query, search] = useState("");
  const [mobile, setMobile] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width:639px)");
    const resize = () => setMobile(media.matches);
    resize();
    media.addEventListener("change", resize);
    const unsubscribe = subscribeToSessionChanges(() => retry((n) => n + 1));
    return () => {
      unsubscribe();
      media.removeEventListener("change", resize);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(15000),
    ]);
    async function load() {
      const events = new Map<string, Choice>();
      let page = 1;
      while (true) {
        const response = await fetch(
          "/api/v1/events?" +
            (expense ? "" : "status=UPCOMING&") +
            "limit=100&page=" +
            page,
          { cache: "no-store", signal },
        );
        if (!response.ok) throw Error();
        const { data, pagination } = await response.json();
        for (const event of data)
          if (event.status !== "CANCELLED") events.set(event.id, event);
        if (page >= pagination.totalPages) break;
        page++;
      }
      if (!controller.signal.aborted) {
        setItems(Array.from(events.values()));
        setError(false);
      }
    }
    void load().catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [attempt, invalid, expense]);
  const selected =
    items?.find((item) => item.id === value) ??
    (original?.id === value ? original : undefined);
  useEffect(() => {
    if (items && value && !selected) onMissing(true);
  }, [items, value, selected, onMissing]);
  const date = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: timezone,
  });
  const choices = items?.filter(
    (item) =>
      !(invalid && item.id === value) &&
      item.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  function toggle(next: boolean) {
    setOpen(next);
    if (!next) search("");
  }
  function choose(id: string) {
    change(id);
    toggle(false);
  }
  const button = (
    <button
      type="button"
      id="eventId"
      aria-invalid={invalid}
      aria-describedby="event-hint"
      className="mt-1.5 flex min-h-11 w-full items-center gap-2 rounded-[9px] border border-[#d9cece] px-3 text-left font-normal wrap-anywhere aria-invalid:border-destructive"
    >
      <CalendarDays size={17} className="shrink-0 text-primary" />
      {invalid
        ? "Event unavailable"
        : (selected?.name ?? (expense ? "No linked event" : "No event"))}
      <ChevronDown size={16} className="ml-auto shrink-0" />
    </button>
  );
  const options = (
    <div className="flex min-h-0 flex-col gap-2 p-3">
      <input
        type="search"
        autoComplete="off"
        aria-label="Search events"
        placeholder="Search events"
        className="min-h-11 w-full rounded-lg border px-3"
        value={query}
        onChange={(e) => search(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (query.trim() && choices?.length === 1) choose(choices[0].id);
          }
        }}
      />
      <div className="overflow-y-auto overscroll-contain">
        <button
          className={ui.choice}
          type="button"
          aria-pressed={!value}
          onClick={() => choose("")}
        >
          {expense ? "No linked event" : "No event"}
          {!value && <Check size={16} />}
        </button>
        {choices?.map((item) => (
          <button
            key={item.id}
            type="button"
            className={ui.choice + " text-left"}
            aria-pressed={item.id === value}
            onClick={() => choose(item.id)}
          >
            <CalendarDays size={17} className="shrink-0" />
            <span className="wrap-anywhere">
              {item.name}
              <span className="block text-xs text-muted-foreground">
                {date.format(new Date(item.startsAt))}
              </span>
            </span>
            {item.id === value && <Check size={16} className="ml-auto" />}
          </button>
        ))}
        {!choices?.length && (
          <p className="p-3 text-sm text-muted-foreground" role="status">
            {error
              ? "Couldn’t load events. Close and retry."
              : !items
                ? "Loading events…"
                : query
                  ? "No matching events."
                  : expense
                    ? "No events available. You can save without linking an event."
                    : "No events available. You can create this task without linking it to an event."}
          </p>
        )}
      </div>
    </div>
  );
  return (
    <div className={ui.field}>
      <label htmlFor="eventId">
        Linked Event{" "}
        <span className="font-normal text-muted-foreground">(optional)</span>
      </label>
      {mobile ? (
        <Dialog.Root open={open} onOpenChange={toggle}>
          <Dialog.Trigger asChild>{button}</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35" />
            <Dialog.Content
              aria-describedby={undefined}
              className="fixed inset-x-0 bottom-0 z-50 flex max-h-[80dvh] flex-col rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)]"
            >
              <div className="flex items-center justify-between px-5 pt-3">
                <Dialog.Title className="text-lg font-semibold">
                  Select Event
                </Dialog.Title>
                <Dialog.Close className="p-3" aria-label="Close">
                  <X size={18} />
                </Dialog.Close>
              </div>
              {options}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      ) : (
        <Popover.Root open={open} onOpenChange={toggle}>
          <Popover.Trigger asChild>{button}</Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              aria-label="Select Event"
              align="start"
              sideOffset={5}
              collisionPadding={12}
              className="z-50 flex max-h-[min(24rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] flex-col rounded-xl border bg-white text-sm shadow-xl"
            >
              {options}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
      <small id="event-hint" role={invalid ? "alert" : undefined}>
        {expense
          ? invalid
            ? "This event is no longer available. Select another event or remove the link."
            : "Link this expense to a wedding event."
          : invalid
            ? unavailable.eventId
            : "Link this task to a wedding event."}
      </small>
      {error && (
        <small role="alert">
          We couldn’t load events.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => {
              setError(false);
              retry((n) => n + 1);
            }}
          >
            Retry
          </button>
        </small>
      )}
    </div>
  );
}
