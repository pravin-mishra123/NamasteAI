"use client";
import { useState } from "react";
import { Temporal } from "@js-temporal/polyfill";
import { maxExpenseChoices } from "@/lib/contracts/expenses";
import { Modal } from "../events/modal";
import d from "../events/manage.module.css";
import s from "./expenses.module.css";
import type { Options, Filters } from "./toolbar";
function Choices({
  label,
  options,
  value,
  change,
}: {
  label: string;
  options: Options["events"];
  value?: string;
  change: (v: string) => void;
}) {
  const [search, setSearch] = useState("");
  const selected = value?.split(",").filter(Boolean) ?? [];
  const items = options.filter((o) =>
    o.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const full = selected.length >= maxExpenseChoices;
  return (
    <fieldset className="min-w-0">
      <legend className="font-semibold">
        {label}{" "}
        <span className="ml-2 text-xs font-normal text-muted-foreground">
          {selected.length} selected
        </span>
      </legend>
      <input
        className="my-2 min-h-11 w-full rounded-lg border px-3"
        type="search"
        placeholder={"Search " + label.toLowerCase()}
        aria-label={"Search " + label.toLowerCase()}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {full && (
        <p role="status">
          You can select up to {maxExpenseChoices}. Remove a selection to add
          another.
        </p>
      )}
      <div className="max-h-52 overflow-y-auto">
        {items.map((o) => (
          <label
            key={o.id}
            className="flex min-h-11 cursor-pointer items-center gap-3 wrap-anywhere"
          >
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-primary"
              checked={selected.includes(o.id)}
              disabled={full && !selected.includes(o.id)}
              onChange={(e) =>
                change(
                  (e.target.checked
                    ? [...selected, o.id]
                    : selected.filter((v) => v !== o.id)
                  ).join(","),
                )
              }
            />
            {o.name}
          </label>
        ))}
        {!items.length && (
          <p className="py-3 text-muted-foreground">No matches</p>
        )}
      </div>
    </fieldset>
  );
}
export function FilterDrawer({
  options,
  today,
  initial,
  apply,
  close,
}: {
  options: Options;
  today: string;
  initial: Filters;
  apply: (f: Filters) => void;
  close: () => void;
}) {
  const [categories, setCategories] = useState(initial.categoryId);
  const [events, setEvents] = useState(initial.eventId);
  const [start, from] = useState(initial.start ?? "");
  const [end, to] = useState(initial.end ?? "");
  const [custom, setCustom] = useState(false);
  const [resetCount, resetSearch] = useState(0);
  const date = Temporal.PlainDate.from(today);
  const presets = [
    ["Today", today, today],
    ["Last 7 Days", date.subtract({ days: 6 }).toString(), today],
    ["Last 30 Days", date.subtract({ days: 29 }).toString(), today],
    [
      "This Month",
      date.with({ day: 1 }).toString(),
      date.with({ day: date.daysInMonth }).toString(),
    ],
  ];
  const invalid =
    start.length > 10 || end.length > 10
      ? "Enter a four-digit year."
      : start && end && start > end
        ? "To Date must be on or after From Date."
        : "";
  function reset() {
    resetSearch((n) => n + 1);
    setCategories(undefined);
    setEvents(undefined);
    from("");
    to("");
    setCustom(false);
  }
  return (
    <Modal title="Filter Expenses" close={close} className={s.drawer}>
      <button
        className="absolute top-4 right-16 min-h-10 font-medium text-primary underline"
        onClick={reset}
      >
        Clear All
      </button>
      <div className="mt-4 min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain border-y py-4 pr-2 pl-1">
        <Choices
          key={"categories-" + resetCount}
          label="Category"
          options={options.categories}
          value={categories}
          change={setCategories}
        />
        <Choices
          key={"events-" + resetCount}
          label="Linked Event"
          options={options.events}
          value={events}
          change={setEvents}
        />
        <fieldset className="min-w-0">
          <legend className="font-semibold">Expense Date</legend>
          <div className="my-3 flex flex-wrap gap-2">
            {presets.map(([label, a, b]) => (
              <button
                className={s.preset}
                key={label}
                aria-pressed={!custom && a === start && b === end}
                onClick={() => {
                  from(a);
                  to(b);
                  setCustom(false);
                }}
              >
                {label}
              </button>
            ))}
            <button
              className={s.preset}
              aria-pressed={
                custom ||
                (!!(start || end) &&
                  !presets.some(([, a, b]) => a === start && b === end))
              }
              onClick={() => {
                setCustom(true);
                document.getElementById("expense-start")?.focus();
              }}
            >
              Custom Range
            </button>
          </div>
          <div className={s.dates}>
            <label>
              From Date
              <input
                id="expense-start"
                type="date"
                max="9999-12-31"
                value={start}
                onChange={(e) => {
                  setCustom(true);
                  from(e.target.value);
                }}
              />
            </label>
            <label>
              To Date
              <input
                type="date"
                max="9999-12-31"
                value={end}
                aria-invalid={!!invalid}
                onChange={(e) => {
                  setCustom(true);
                  to(e.target.value);
                }}
              />
            </label>
          </div>
          {invalid && (
            <p role="alert" className="mt-2 text-destructive">
              {invalid}
            </p>
          )}
        </fieldset>
      </div>
      <div className={d.buttons}>
        <button onClick={reset}>Reset Filters</button>
        <button
          className={d.confirm}
          disabled={!!invalid}
          onClick={() =>
            apply({
              categoryId: categories,
              eventId: events,
              start: start || undefined,
              end: end || undefined,
            })
          }
        >
          Apply Filters
        </button>
      </div>
    </Modal>
  );
}
