"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog, Popover } from "radix-ui";
import {
  Check,
  ChevronDown,
  Search,
  UserRound,
  UserRoundMinus,
  X,
} from "lucide-react";
import {
  coordinatorOptions,
  Identity,
  type CoordinatorOption,
} from "./coordinator";
import { subscribeToSessionChanges } from "../auth/session-sync";
import styles from "./events.module.css";

const unavailable =
  "This organizer is no longer available. Select another organizer or leave the event unassigned.";

export function CoordinatorPicker({
  task = false,
  current,
  value,
  onChange,
  invalid,
  onUnavailable,
}: {
  task?: boolean;
  current: string;
  value?: string;
  onChange: (id?: string) => void;
  invalid: boolean;
  onUnavailable: (missing: boolean) => void;
}) {
  const field = task ? "assigneeId" : "coordinator";
  const heading = task ? "Select Assignee" : "Select Event Coordinator";
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [query, setQuery] = useState("");
  const [members, setMembers] = useState<CoordinatorOption[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  useEffect(
    () => subscribeToSessionChanges(() => setAttempt((v) => v + 1)),
    [],
  );
  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const resize = () => setMobile(media.matches);
    resize();
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    if (task || window.location.hash !== "#coordinator") return;
    // Wait for the responsive trigger to mount before opening its portal.
    const frame = requestAnimationFrame(() => {
      trigger.current?.scrollIntoView({ block: "center" });
      setOpen(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [task]);
  useEffect(() => {
    if (invalid) {
      trigger.current?.focus();
      trigger.current?.scrollIntoView({ block: "center" });
    }
  }, [invalid]);
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(10000),
    ]);
    async function load() {
      try {
        const response = await fetch("/api/v1/organizers", {
          cache: "no-store",
          signal,
        });
        if (!response.ok) throw new Error();
        const { data } = await response.json();
        if (!Array.isArray(data)) throw new Error();
        if (!controller.signal.aborted) {
          setMembers(coordinatorOptions(data));
          setFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt, invalid]);

  const selected = members?.find((m) => m.id === value);
  useEffect(() => {
    if (members && value && !selected) onUnavailable(true);
  }, [members, value, selected, onUnavailable]);
  const missing = invalid || !!(members && value && !selected);
  const term = query.trim().toLowerCase();
  const options =
    members?.filter(
      (m) =>
        (m.name.toLowerCase().includes(term) ||
          m.email?.toLowerCase().includes(term)) &&
        !(invalid && m.id === value),
    ) ?? [];
  function toggle(next: boolean) {
    setOpen(next);
    if (!next) setQuery("");
  }
  function choose(id?: string) {
    onChange(id);
    toggle(false);
  }
  const button = (
    <button
      ref={trigger}
      type="button"
      id={field}
      aria-describedby={field + "-hint"}
      aria-invalid={missing}
      className="mt-1.5 flex min-h-11 w-full scroll-mt-28 cursor-pointer items-center gap-2.5 rounded-[9px] border border-[#d9cece] bg-white px-3 py-1 text-left font-normal aria-invalid:border-destructive"
    >
      {selected && !invalid ? (
        <Identity person={selected} current={current} />
      ) : (
        <>
          <UserRound size={18} className="shrink-0 text-primary" />
          {!value
            ? "Unassigned"
            : missing
              ? "Organizer unavailable"
              : failed
                ? "Current assignment unchanged"
                : "Loading organizer…"}
        </>
      )}
      <ChevronDown size={18} className="ml-auto shrink-0 text-primary" />
    </button>
  );
  const selector = (
    <div className="flex min-h-0 flex-col gap-2 p-3">
      <label className="flex shrink-0 items-center gap-2 rounded-lg border bg-background px-3 focus-within:border-primary">
        <Search size={17} className="shrink-0 text-muted-foreground" />
        <input
          ref={search}
          type="search"
          aria-label="Search organizers"
          placeholder="Search organizers"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (term && options.length === 1) choose(options[0].id);
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              e.currentTarget
                .closest("label")
                ?.nextElementSibling?.querySelector("button")
                ?.focus();
            }
          }}
          className="h-11 min-w-0 flex-1 text-base outline-none sm:text-sm"
        />
      </label>
      <div
        className="min-h-0 overflow-y-auto overscroll-contain"
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          const target = e.target as HTMLElement;
          if (e.key === "ArrowDown")
            (target.nextElementSibling as HTMLElement | null)?.focus();
          else
            (
              (target.previousElementSibling as HTMLElement | null) ??
              search.current
            )?.focus();
        }}
      >
        {!term && (
          <button
            type="button"
            className={styles.choice}
            aria-pressed={!value}
            onClick={() => choose()}
          >
            <UserRoundMinus size={18} className="mx-2" />
            Unassigned{!value && <Check size={18} className="ml-auto" />}
          </button>
        )}
        {options.map((m) => (
          <button
            type="button"
            key={m.id}
            className={styles.choice}
            aria-pressed={value === m.id}
            onClick={() => choose(m.id)}
          >
            <Identity person={m} current={current} />
            {value === m.id && <Check size={18} className="ml-auto shrink-0" />}
          </button>
        ))}
        {!members && (
          <p className="p-3 text-muted-foreground">
            {failed
              ? "Close and retry loading organizers."
              : "Loading organizers…"}
          </p>
        )}
        {members && term && !options.length && (
          <div className="p-5 text-center" role="status">
            <strong>No organizers found</strong>
            <p className="mt-1 text-muted-foreground">
              Try searching with a different name.
            </p>
            <button
              type="button"
              className="mt-3 cursor-pointer font-medium text-primary"
              onClick={() => {
                setQuery("");
                search.current?.focus();
              }}
            >
              Clear Search
            </button>
          </div>
        )}
      </div>
    </div>
  );
  return (
    <div className={styles.field}>
      <label htmlFor={field}>
        {task ? "Assign To" : "Event Coordinator"}{" "}
        <span className="font-normal text-muted-foreground">(optional)</span>
      </label>
      {mobile ? (
        <Dialog.Root open={open} onOpenChange={toggle}>
          <Dialog.Trigger asChild>{button}</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35" />
            <Dialog.Content
              aria-describedby={undefined}
              className="fixed inset-x-0 bottom-0 z-50 flex max-h-[80dvh] flex-col rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-xl"
            >
              <div className="flex shrink-0 items-center justify-between px-5 pt-3">
                <Dialog.Title className="text-lg font-semibold">
                  {heading}
                </Dialog.Title>
                <Dialog.Close className="p-3" aria-label="Close">
                  <X size={18} />
                </Dialog.Close>
              </div>
              {selector}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      ) : (
        <Popover.Root open={open} onOpenChange={toggle}>
          <Popover.Trigger asChild>{button}</Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              aria-label={heading}
              align="start"
              sideOffset={5}
              collisionPadding={12}
              className="z-50 flex max-h-[min(24rem,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] flex-col rounded-xl border bg-white text-sm shadow-xl"
            >
              {selector}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
      <small id={field + "-hint"} role={missing ? "alert" : undefined}>
        {missing
          ? task
            ? "This organizer is no longer available. Select another organizer or leave the task unassigned."
            : unavailable
          : task
            ? "Choose an organizer responsible for this task."
            : "Choose an organizer to coordinate this event."}
      </small>
      {failed && (
        <small role="alert">
          We couldn’t load organizers. Please try again.{" "}
          <button
            type="button"
            className="cursor-pointer font-semibold underline"
            onClick={() => {
              setFailed(false);
              setAttempt((v) => v + 1);
            }}
          >
            Retry
          </button>
        </small>
      )}
    </div>
  );
}
