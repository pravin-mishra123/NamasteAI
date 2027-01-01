"use client";
import { amountInWords } from "./words";
import { useState, useRef, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DropdownMenu as Menu } from "radix-ui";
import {
  Search,
  SearchX,
  SlidersHorizontal,
  ArrowUpDown,
  FolderCog,
  X,
  Check,
} from "lucide-react";
import type {
  expenseOptions,
  listExpenses,
} from "@/server/modules/expenses/service";
import {
  expensePath,
  expenseBrowse,
  expenseSorts,
  removeExpenseFilter,
  type ExpenseFilter,
  rupees,
  type ExpenseQuery,
} from "@/lib/contracts/expenses";
import { Modal } from "../events/modal";
import ui from "../events/events.module.css";
import d from "../events/manage.module.css";
import s from "../tasks/browse.module.css";
import styles from "./expenses.module.css";
import { FilterDrawer } from "./filter-drawer";

type Sort = keyof typeof expenseSorts;
export type Options = Awaited<ReturnType<typeof expenseOptions>>;
export type Filters = Pick<
  ExpenseQuery,
  "eventId" | "categoryId" | "start" | "end"
>;
const cleared = {
  categoryId: undefined,
  eventId: undefined,
  start: undefined,
  end: undefined,
};
const dateLabel = (v: string) =>
  new Date(v).toLocaleDateString("en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  });
export function ExpenseToolbar({
  query,
  options,
  admin,
  today,
  pagination,
}: {
  query: ExpenseQuery;
  options: Options | null;
  admin: boolean;
  today: string;
  pagination?: Awaited<ReturnType<typeof listExpenses>>["pagination"];
}) {
  const router = useRouter();
  const [pending, transition] = useTransition();
  const [text, setText] = useState(query.q ?? "");
  const [drawer, open] = useState(false);
  const [sheet, show] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Keep rapid actions based on the latest request while navigation is pending.
  const requested = useRef(query);
  const activeSort = query.sort ?? "newest";
  useEffect(() => {
    const reset = () => {
      clearTimeout(timer.current);
      requested.current = expenseBrowse(
        Object.fromEntries(new URLSearchParams(location.search)),
      );
      setText(requested.current.q ?? "");
    };
    window.addEventListener("popstate", reset);
    return () => {
      window.removeEventListener("popstate", reset);
      clearTimeout(timer.current);
    };
  }, []);
  function update(change: Partial<ExpenseQuery>, search = text) {
    clearTimeout(timer.current);
    requested.current = {
      ...requested.current,
      ...change,
      q: search.trim(),
      page: 1,
    };
    const next = expensePath("/expenses", requested.current);
    transition(() => router.replace(next, { scroll: false }));
  }
  function search(value: string) {
    setText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => update({}, value), 350);
  }
  function clearSearch() {
    setText("");
    update({}, "");
  }
  function sort(value: Sort) {
    show(false);
    update({ sort: value });
  }
  const chips: (ExpenseFilter & { label: string })[] = [];
  for (const field of ["categoryId", "eventId"] as const) {
    const choices =
      field === "categoryId" ? options?.categories : options?.events;
    const ids = query[field]?.split(",") ?? [];
    for (const id of ids)
      chips.push({
        field,
        id,
        label: choices?.find((c) => c.id === id)?.name ?? "Unavailable",
      });
  }
  if (query.start || query.end)
    chips.push({
      field: "dates",
      label:
        query.start && query.end
          ? dateLabel(query.start) + " – " + dateLabel(query.end)
          : query.start
            ? "From " + dateLabel(query.start)
            : "Until " + dateLabel(query.end!),
    });
  const filtered = !!(chips.length || query.q);
  const sorts = Object.keys(expenseSorts) as Sort[];
  const label = (
    <>
      <ArrowUpDown size={17} />
      {expenseSorts[activeSort]}
    </>
  );
  return (
    <>
      <div className={s.tools + " " + styles.toolbar}>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            update({});
          }}
        >
          <Search size={18} className="shrink-0" />
          <input
            aria-label="Search expenses by title, notes or payer"
            placeholder="Search expenses by title, notes or payer"
            type="search"
            maxLength={120}
            value={text}
            onChange={(e) => search(e.target.value)}
          />
          {text && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear search"
            >
              <X size={17} />
            </button>
          )}
        </form>
        <button disabled={!options} onClick={() => open(true)}>
          <SlidersHorizontal size={17} />
          Filters{chips.length > 0 && <b>{chips.length}</b>}
        </button>
        <Menu.Root>
          <Menu.Trigger className={styles.desktopSort}>{label}</Menu.Trigger>
          <Menu.Portal>
            <Menu.Content className={d.menu} align="end" collisionPadding={12}>
              {sorts.map((v) => (
                <Menu.Item key={v} onSelect={() => sort(v)}>
                  {expenseSorts[v]}
                  {activeSort === v && (
                    <Check className="ml-auto text-primary" />
                  )}
                </Menu.Item>
              ))}
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
        <button className={styles.mobileSort} onClick={() => show(true)}>
          {label}
        </button>
        {admin && (
          <a href={expensePath("/expenses/categories", query)}>
            <FolderCog size={18} />
            Manage Categories
          </a>
        )}
      </div>
      {chips.length > 0 && (
        <div className={s.chips}>
          {chips.map((c) => (
            <button
              key={c.field === "dates" ? c.field : c.field + c.id}
              aria-label={"Remove " + c.label}
              onClick={() => update(removeExpenseFilter(requested.current, c))}
            >
              {c.label}
              <X size={14} />
            </button>
          ))}
          <button onClick={() => update(cleared)}>Clear All Filters</button>
        </div>
      )}
      {sheet && (
        <Modal title="Sort Expenses" close={() => show(false)}>
          {sorts.map((v) => (
            <button
              key={v}
              className="flex min-h-12 w-full items-center justify-between border-b aria-pressed:font-semibold aria-pressed:text-primary"
              aria-pressed={v === activeSort}
              onClick={() => sort(v)}
            >
              {expenseSorts[v]}
              {activeSort === v && <Check size={17} />}
            </button>
          ))}
        </Modal>
      )}
      {drawer && options && (
        <FilterDrawer
          options={options}
          today={today}
          initial={query}
          close={() => open(false)}
          apply={(filters) => {
            open(false);
            update(filters);
          }}
        />
      )}
      {pending ? (
        <div
          role="status"
          className="mb-4 animate-pulse rounded-xl bg-secondary p-4"
        >
          Updating expenses…
        </div>
      ) : (
        pagination &&
        options &&
        filtered &&
        pagination.overallTotal > 0 && (
          <>
            <div
              role="status"
              className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white px-5 py-3 text-sm"
            >
              <span>
                Showing {pagination.total} of {pagination.overallTotal}{" "}
                {pagination.overallTotal === 1 ? "expense" : "expenses"}
              </span>
              <span>
                Matching expenditure{" "}
                <strong className="ml-1 text-base text-primary">
                  {rupees(pagination.matchingPaise)}
                </strong>
                <span className={styles.words}>
                  {amountInWords(pagination.matchingPaise)}
                </span>
              </span>
            </div>
            {!pagination.total && (
              <section className={ui.empty}>
                <SearchX size={36} className="mb-4 text-primary" />
                <h2>
                  {chips.length
                    ? "No expenses match your filters"
                    : "No matching expenses"}
                </h2>
                <p className="my-4 text-muted-foreground">
                  {chips.length
                    ? "Try adjusting your filters or clearing them to see more expenses."
                    : "We couldn’t find any expenses matching your search."}
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  {chips.length ? (
                    <>
                      <button
                        className={ui.primary}
                        onClick={() => update(cleared)}
                      >
                        Clear Filters
                      </button>
                      <button
                        className="min-h-11 rounded-lg border px-5 font-medium"
                        onClick={() => open(true)}
                      >
                        Edit Filters
                      </button>
                    </>
                  ) : (
                    <button className={ui.primary} onClick={clearSearch}>
                      Clear Search
                    </button>
                  )}
                </div>
              </section>
            )}
          </>
        )
      )}
    </>
  );
}
