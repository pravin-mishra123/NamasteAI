"use client";
import {
  useEffect,
  useState,
  useRef,
  useTransition,
  useOptimistic,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import controls from "@/components/ui/switcher.module.css";
import {
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  FolderCog,
  Plus,
  X,
  Check,
  ClipboardList,
  UserRound,
  Columns3,
  List,
} from "lucide-react";
import {
  taskPath,
  layoutKey,
  maxFilterSelections,
  sortNames,
  dueNames,
  priorityNames,
  statusNames,
  type TaskQuery,
  type Option,
} from "@/lib/contracts/tasks";
import type { filterChoices } from "@/server/modules/tasks/search";
import { coordinatorOptions, roleName } from "../events/coordinator";
import { TaskPanel } from "./panel";
import { Success } from "./success";
import ui from "../events/events.module.css";
import d from "../events/manage.module.css";
import s from "./browse.module.css";

const clear = {
  status: undefined,
  priority: undefined,
  categoryId: undefined,
  due: undefined,
  eventId: undefined,
  assigneeId: undefined,
};
type Field = keyof typeof clear;
const labels: Record<Field, string> = {
  status: "Status",
  priority: "Priority",
  assigneeId: "Assigned To",
  categoryId: "Category",
  eventId: "Linked Event",
  due: "Due Date",
};
const fields = Object.keys(labels) as Field[];
const split = (v?: string) => v?.split(",") ?? [];
function toggle(v: string | undefined, id: string) {
  const selected = split(v);
  return (
    (selected.includes(id)
      ? selected.filter((x) => x !== id)
      : [...selected, id]
    ).join(",") || undefined
  );
}
type Props = {
  query: TaskQuery;
  current: string;
  choices: Awaited<ReturnType<typeof filterChoices>> | null;
  categories: (Option & { archived: boolean })[] | null;
  total?: number;
  children: ReactNode;
};
export function Explorer({
  query: applied,
  current,
  choices,
  categories,
  total,
  children,
}: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  // A second control may change before the previous navigation completes.
  const [query, selectQuery] = useOptimistic(applied);
  const [text, setText] = useState(query.q ?? "");
  const [panel, show] = useState<"filter" | "sort">();
  const [draft, setDraft] = useState(query);
  const selectedCategories = new Set(split(draft.categoryId));
  const atCategoryLimit = selectedCategories.size >= maxFilterSelections;
  const [person, findPerson] = useState("");
  const [category, findCategory] = useState("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    function restore() {
      clearTimeout(timer.current);
      setText(new URLSearchParams(location.search).get("q") ?? "");
      show(undefined);
    }
    window.addEventListener("popstate", restore);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("popstate", restore);
    };
  }, []);
  const mine = query.view === "mine";
  const members = coordinatorOptions(choices?.members ?? []);
  const names: Record<Field, Record<string, string>> = {
    status: statusNames,
    priority: priorityNames,
    due: dueNames,
    categoryId: {
      none: "Uncategorized",
      ...Object.fromEntries(
        (categories ?? []).map((c) => [
          c.id,
          c.archived ? c.name + " (archived)" : c.name,
        ]),
      ),
    },
    eventId: {
      none: "No linked event",
      ...Object.fromEntries((choices?.events ?? []).map((e) => [e.id, e.name])),
    },
    assigneeId: {
      me: "Assigned to Me",
      none: "Unassigned",
      ...Object.fromEntries(
        members
          .filter((m) => m.id !== current)
          .map((m) => [
            m.id,
            m.name + (m.email ? " · " + m.email : "") + " · " + roleName(m),
          ]),
      ),
    },
  };
  const chips = fields.flatMap((field) =>
    mine && field === "assigneeId"
      ? []
      : split(query[field]).map((id) => ({
          field,
          id,
          name: names[field][id] ?? "Unavailable",
        })),
  );
  function go(change: Partial<TaskQuery>, search = text, page = 1) {
    clearTimeout(timer.current);
    show(undefined);
    const next = {
      ...query,
      ...change,
      column: undefined,
      q: search.trim() || undefined,
      page,
    };
    if (next.view === "mine") next.assigneeId = undefined;
    start(() => {
      selectQuery(next);
      router.replace(taskPath("/tasks", next), { scroll: false });
    });
  }
  function search(value: string) {
    setText(value);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => go({}, value), 350);
  }
  function closePanel() {
    show(undefined);
    if (text.trim() !== (query.q ?? "")) go({});
  }
  function openFilters() {
    clearTimeout(timer.current);
    setDraft(query);
    findPerson("");
    findCategory("");
    show("filter");
  }
  const sorted = query.sort ?? "newest";
  const board = query.layout === "board";
  const navigation =
    text.trim() === (query.q ?? "")
      ? query
      : { ...query, q: text.trim() || undefined, page: 1 };
  const empty = total === 0 && (mine || query.q || chips.length);
  return (
    <>
      <Success />
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>Tasks &amp; Checklist</h1>
          <p className="mt-1 text-muted-foreground">
            Organize your wedding preparations and keep everyone on track.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-primary/30 bg-white px-3 font-semibold text-primary hover:bg-secondary"
            href={taskPath("/tasks/starter", navigation)}
          >
            <ClipboardList size={17} /> Starter Checklist
          </a>
          <a className={ui.primary} href={taskPath("/tasks/new", navigation)}>
            <Plus size={18} />
            Add Task
          </a>
        </div>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={controls.switcher} role="group" aria-label="Task scope">
          {(["all", "mine"] as const).map((view) => (
            <button
              key={view}
              aria-pressed={mine === (view === "mine")}
              onClick={() => {
                if (mine !== (view === "mine"))
                  go({ view, assigneeId: undefined });
              }}
            >
              {view === "all" ? (
                <ClipboardList size={17} />
              ) : (
                <UserRound size={17} />
              )}
              {view === "all" ? "All Tasks" : "My Tasks"}
            </button>
          ))}
        </div>
        <div
          className={controls.switcher}
          role="group"
          aria-label="Task layout"
        >
          {(["list", "board"] as const).map((layout) => (
            <button
              key={layout}
              aria-pressed={board === (layout === "board")}
              onClick={() => {
                try {
                  document.cookie =
                    layoutKey(current) +
                    "=" +
                    layout +
                    "; Path=/tasks; Max-Age=31536000; SameSite=Lax";
                } catch {
                  // The explicit URL still works when cookies cannot be written.
                }
                go(
                  { layout },
                  text,
                  text.trim() === (query.q ?? "") ? query.page : 1,
                );
              }}
            >
              {layout === "list" ? (
                <>
                  <List size={17} />
                  List View
                </>
              ) : (
                <>
                  <Columns3 size={17} />
                  Board View
                </>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className={s.tools}>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            go({});
          }}
        >
          <Search size={18} />
          <input
            type="search"
            aria-label="Search tasks"
            maxLength={120}
            value={text}
            placeholder="Search tasks by title or description"
            onChange={(e) => search(e.target.value)}
          />
          {text && (
            <button
              aria-label="Clear search"
              onClick={() => {
                setText("");
                go({}, "");
              }}
              type="button"
            >
              <X size={16} />
            </button>
          )}
        </form>
        <TaskPanel
          title="Filter Tasks"
          className={s.filter}
          open={panel === "filter"}
          onOpenChange={(next) => (next ? openFilters() : closePanel())}
          trigger={
            <button>
              <SlidersHorizontal size={17} /> Filters{" "}
              {chips.length > 0 && <b>{chips.length}</b>}
            </button>
          }
        >
          <div className={s.groups}>
            {fields
              .filter((f) => !mine || f !== "assigneeId")
              .map((f) => {
                const multiple =
                  f === "categoryId" || f === "priority" || f === "status";
                const term =
                  f === "categoryId"
                    ? category
                    : f === "assigneeId"
                      ? person
                      : "";
                const entries = Object.entries(names[f]).filter(([, name]) =>
                  name.toLowerCase().includes(term.trim().toLowerCase()),
                );
                return (
                  <fieldset key={f}>
                    <legend>{labels[f]}</legend>
                    {(f === "categoryId" || f === "assigneeId") && (
                      <input
                        type="search"
                        aria-label={
                          f === "categoryId"
                            ? "Search categories"
                            : "Search organizers"
                        }
                        placeholder={
                          f === "categoryId"
                            ? "Search categories"
                            : "Search organizers"
                        }
                        value={term}
                        onChange={(e) =>
                          (f === "categoryId" ? findCategory : findPerson)(
                            e.target.value,
                          )
                        }
                      />
                    )}
                    {!multiple && (
                      <label>
                        <input
                          type="radio"
                          name={f}
                          checked={!draft[f]}
                          onChange={() =>
                            setDraft({ ...draft, [f]: undefined })
                          }
                        />
                        {f === "due"
                          ? "Any date"
                          : f === "eventId"
                            ? "All Events"
                            : "All Organizers"}
                      </label>
                    )}
                    {entries.map(([id, name]) => (
                      <label key={id}>
                        <input
                          type={multiple ? "checkbox" : "radio"}
                          name={f}
                          checked={
                            f === "categoryId"
                              ? selectedCategories.has(id)
                              : split(draft[f]).includes(id)
                          }
                          disabled={
                            f === "categoryId" &&
                            atCategoryLimit &&
                            !selectedCategories.has(id)
                          }
                          onChange={() =>
                            setDraft({
                              ...draft,
                              [f]: multiple ? toggle(draft[f], id) : id,
                            })
                          }
                        />
                        {name}
                      </label>
                    ))}
                    {!entries.length && <p>No matches</p>}
                  </fieldset>
                );
              })}
          </div>
          {atCategoryLimit && (
            <p role="status" className="mt-3 text-sm text-primary">
              You’ve selected the maximum of {maxFilterSelections} categories.
              Deselect one to choose another.
            </p>
          )}
          <div className={d.buttons}>
            <button
              onClick={() => {
                setDraft({ ...draft, ...clear });
                findPerson("");
                findCategory("");
              }}
            >
              Reset Filters
            </button>
            <button className={d.confirm} onClick={() => go(draft)}>
              Apply Filters
            </button>
          </div>
        </TaskPanel>
        <TaskPanel
          title="Sort by"
          className={s.sort}
          open={panel === "sort"}
          onOpenChange={(next) => {
            if (next) {
              clearTimeout(timer.current);
              show("sort");
            } else closePanel();
          }}
          trigger={
            <button aria-label={"Sort by " + sortNames[sorted]}>
              <ArrowUpDown size={17} />
              <span className="hidden lg:inline">{sortNames[sorted]}</span>
              <span className="lg:hidden">Sort</span>
            </button>
          }
        >
          {Object.entries(sortNames).map(([key, name]) => (
            <button
              className="flex min-h-11 w-full items-center justify-between rounded-lg px-2 hover:bg-muted"
              aria-pressed={key === sorted}
              key={key}
              onClick={() => go({ sort: key as TaskQuery["sort"] })}
            >
              {name}
              {key === sorted && <Check size={17} />}
            </button>
          ))}
        </TaskPanel>
        <a href={taskPath("/tasks/categories", navigation)}>
          <FolderCog size={18} />
          Manage Categories
        </a>
      </div>
      {chips.length > 0 && (
        <div className={s.chips}>
          {chips.map(({ field, id, name }) => (
            <button
              key={field + id}
              aria-label={"Remove " + labels[field] + ": " + name}
              onClick={() => go({ [field]: toggle(query[field], id) })}
            >
              {labels[field]}: {name}
              <X size={14} />
            </button>
          ))}
          <button onClick={() => go(clear)}>Clear All Filters</button>
        </div>
      )}
      <div aria-live="polite" aria-busy={pending}>
        {pending ? (
          <div
            role="status"
            aria-label="Loading tasks"
            className={
              board
                ? "grid animate-pulse gap-4 sm:grid-cols-2 lg:grid-cols-3"
                : "animate-pulse space-y-3"
            }
          >
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className={
                  board
                    ? "hidden h-72 rounded-xl border bg-white first:block sm:block sm:last:hidden lg:last:block"
                    : "h-24 rounded-xl border bg-white"
                }
              />
            ))}
          </div>
        ) : total === undefined || !choices || !categories ? (
          <div className={ui.empty}>
            <p role="alert">We couldn’t load your tasks. Please try again.</p>
            <button
              className={ui.primary}
              onClick={() => start(() => router.refresh())}
            >
              Retry
            </button>
          </div>
        ) : empty ? (
          <section className={ui.empty}>
            <ClipboardList size={36} className="mb-4 text-primary" />
            <h2>
              {chips.length
                ? "No tasks match your filters"
                : query.q
                  ? "No matching tasks"
                  : "No tasks assigned to you"}
            </h2>
            <p className="my-4 text-muted-foreground">
              {chips.length
                ? "Try changing or clearing your filters."
                : query.q
                  ? "Try another keyword or clear your search."
                  : "Tasks assigned to you will appear here."}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {chips.length ? (
                <>
                  <button className={ui.primary} onClick={() => go(clear)}>
                    Clear Filters
                  </button>
                  <button onClick={openFilters}>Edit Filters</button>
                </>
              ) : null}
              {query.q ? (
                <button
                  className={ui.primary}
                  onClick={() => {
                    setText("");
                    go({}, "");
                  }}
                >
                  Clear Search
                </button>
              ) : (
                !chips.length && (
                  <button
                    className={ui.primary}
                    onClick={() => go({ view: "all" })}
                  >
                    View All Tasks
                  </button>
                )
              )}
            </div>
          </section>
        ) : (
          <>
            {(mine || query.q || chips.length > 0) && (
              <p className="mb-3 text-sm text-muted-foreground">
                {total} matching {total === 1 ? "task" : "tasks"}
                {mine ? " assigned to you" : ""}
              </p>
            )}
            {children}
          </>
        )}
      </div>
    </>
  );
}
