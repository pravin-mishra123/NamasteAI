"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarCheck,
  Mail,
  Camera,
  Utensils,
  Shirt,
  PartyPopper,
  Flower2,
  ClipboardCheck,
  Search,
  Check,
  Info,
  ChevronDown,
  LoaderCircle,
  CheckCircle2,
} from "lucide-react";
import { starterGroups, starterIds } from "@/lib/contracts/starter";
import { priorityNames } from "@/lib/contracts/tasks";
import { redirectAfterSessionEnd, sessionEnded } from "../auth/session-sync";
import { taskSuccess } from "./success";
import { Modal } from "../events/modal";
import d from "../events/manage.module.css";
import ui from "../events/events.module.css";
import s from "./tasks.module.css";

const icons = [
  CalendarCheck,
  Mail,
  Camera,
  Utensils,
  Shirt,
  PartyPopper,
  Flower2,
  ClipboardCheck,
];
const count = (n: number) => n + (n === 1 ? " task" : " tasks");
const card = "rounded-xl border bg-white shadow-sm";
const check =
  "size-5 shrink-0 cursor-pointer accent-primary disabled:cursor-default";
type Props = {
  current: string;
  weddingId: string;
  back: string;
  existing: string[];
};
type Result = { added: string[]; alreadyAdded: string[] };

export function StarterChecklist({
  current,
  weddingId,
  back,
  existing,
}: Props) {
  const router = useRouter();
  const [query, search] = useState("");
  const [selection, setSelection] = useState<string[]>([]);
  const [expanded, expand] = useState<string[]>([starterGroups[0].name]);
  const [review, show] = useState(false);
  const [busy, saving] = useState(false);
  const [error, warn] = useState("");
  const [result, finish] = useState<Result>();
  const [leave, ask] = useState("");
  const leaving = useRef(false);
  const batch = useRef<{ ids: string; key: string } | null>(null);
  const imported = new Set([
    ...existing,
    ...(result?.added ?? []),
    ...(result?.alreadyAdded ?? []),
  ]);
  const selected = selection.filter((id) => !imported.has(id));
  const n = selected.length;
  const taken = selection.length - n;
  useEffect(() => {
    function refresh() {
      if (!document.hidden && !busy && !result) router.refresh();
    }
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [router, busy, result]);
  const allDone = starterIds.every((id) => imported.has(id));
  const term = query.trim().toLowerCase();
  const groups = starterGroups
    .map((group, index) => ({
      ...group,
      Icon: icons[index],
      items: group.items.filter(
        (t) =>
          group.name.toLowerCase().includes(term) ||
          t.title.toLowerCase().includes(term),
      ),
    }))
    .filter((g) => g.items.length);
  const visible = groups.flatMap((g) => g.items.map((t) => t.id));
  const message = result
    ? count(result.added.length) + " added successfully."
    : "";
  useEffect(() => {
    if (!n) return;
    function guard(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        !(e.target instanceof Element)
      )
        return;
      const a = e.target.closest("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.target === "_blank") return;
      e.preventDefault();
      if (!busy) ask(a.href);
    }
    function unload(e: BeforeUnloadEvent) {
      if (!leaving.current) e.preventDefault();
    }
    function ended() {
      leaving.current = true;
    }
    document.addEventListener("click", guard, true);
    window.addEventListener("beforeunload", unload);
    window.addEventListener(sessionEnded, ended);
    return () => {
      document.removeEventListener("click", guard, true);
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener(sessionEnded, ended);
    };
  }, [n, busy]);
  function checkbox(ids: string[], label: string) {
    const available = ids.filter((id) => !imported.has(id));
    const checked = available.filter((id) => selected.includes(id)).length;
    return (
      <input
        type="checkbox"
        aria-label={label}
        className={check}
        disabled={!available.length}
        checked={!!available.length && checked === available.length}
        ref={(node) => {
          if (node)
            node.indeterminate = checked > 0 && checked < available.length;
        }}
        onChange={(e) =>
          setSelection(
            e.target.checked
              ? [...new Set([...selected, ...available])]
              : selected.filter((id) => !available.includes(id)),
          )
        }
      />
    );
  }
  async function submit() {
    if (!n || busy) return;
    saving(true);
    warn("");
    try {
      const ids = JSON.stringify([...selected].sort());
      if (batch.current?.ids !== ids)
        batch.current = { ids, key: crypto.randomUUID() };
      const response = await fetch("/api/v1/tasks/starter", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Expected-Account-Id": current,
          "X-Expected-Wedding-Id": weddingId,
          "Idempotency-Key": batch.current.key,
        },
        body: JSON.stringify({ ids: selected }),
        signal: AbortSignal.timeout(20000),
      });
      if ([401, 403, 412].includes(response.status))
        return redirectAfterSessionEnd("/access-check");
      if (response.status === 429) {
        warn("Too many requests. Try again in a minute.");
        return;
      }
      if (!response.ok) throw new Error();
      const { data } = await response.json();
      finish(data);
      setSelection([]);
      show(false);
      search("");
    } catch {
      warn("We couldn’t add your tasks. Check your connection and try again.");
    } finally {
      saving(false);
    }
  }
  function viewTasks() {
    if (result?.added.length) taskSuccess(message, "/tasks?layout=list");
    else window.location.assign("/tasks");
  }
  return (
    <>
      <a
        className="mb-3 inline-flex min-h-11 items-center gap-2 font-medium text-primary"
        href={back}
      >
        <ArrowLeft size={17} />
        Back to Tasks
      </a>
      <h1>Wedding Starter Checklist</h1>
      {taken > 0 && (
        <p role="status" className="mt-3 text-emerald-800">
          {count(taken)} already added. Your selection has been updated.
        </p>
      )}
      <p className="mt-2 mb-5 text-muted-foreground">
        Choose the tasks that matter to your celebration. You can customize them
        anytime.
      </p>
      {allDone ? (
        <section className={ui.empty}>
          <CheckCircle2 className="mb-4 text-emerald-700" size={36} />
          <h2>Your starter checklist is complete</h2>
          <p className="my-4">All suggested tasks have already been added.</p>
          <button className={ui.primary} onClick={viewTasks}>
            View Tasks
          </button>
        </section>
      ) : (
        <>
          <p className="mb-4 flex items-center gap-2 rounded-xl bg-secondary p-4 text-primary">
            <Info size={18} className="shrink-0" />
            Only selected tasks will be added to your checklist.
          </p>
          <div
            className={
              card + " mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 p-4"
            }
          >
            <label className="flex min-h-11 w-full items-center gap-2 rounded-lg border px-3 lg:w-auto lg:flex-1">
              <Search size={17} />
              <input
                type="search"
                aria-label="Search suggested tasks"
                placeholder="Search suggested tasks"
                className="min-w-0 flex-1 py-2"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  if (e.target.value.trim())
                    expand(starterGroups.map((g) => g.name));
                }}
              />
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-2">
              {checkbox(visible, term ? "Select matching tasks" : "Select All")}
              {term ? "Select matches" : "Select All"}
            </label>
            <button
              className="min-h-11 font-semibold text-primary"
              disabled={!n}
              onClick={() => setSelection([])}
            >
              Clear Selection
            </button>
            <span className="hidden rounded-full bg-muted px-3 py-1 md:inline">
              {count(n)} selected
            </span>
          </div>
          {!groups.length && (
            <div className={card + " p-8 text-center"}>
              <h2>No matching suggestions</h2>
              <button
                className="mt-3 font-semibold text-primary"
                onClick={() => search("")}
              >
                Clear search
              </button>
            </div>
          )}
          <div className="space-y-4 pb-5">
            {groups.map(({ name, items, Icon }) => {
              const open = expanded.includes(name);
              return (
                <section className={card} key={name}>
                  <div className="flex items-center gap-2 px-3 sm:gap-4 sm:px-5">
                    <label className="flex min-h-11 cursor-pointer items-center">
                      {checkbox(
                        items.map((t) => t.id),
                        "Select " + name,
                      )}
                    </label>
                    <button
                      aria-expanded={open}
                      className="flex min-h-16 flex-1 items-center gap-2 py-3 text-left sm:gap-3"
                      onClick={() => {
                        expand(
                          open
                            ? expanded.filter((a) => a !== name)
                            : [...expanded, name],
                        );
                      }}
                    >
                      <Icon size={20} className="shrink-0 text-primary" />
                      <span className="flex flex-1 flex-wrap items-center justify-between gap-1">
                        <strong className="text-base">{name}</strong>
                        <span className="text-xs text-muted-foreground">
                          {items.filter((t) => selected.includes(t.id)).length}/
                          {items.length} selected
                        </span>
                      </span>
                      <ChevronDown
                        size={17}
                        className={open ? "rotate-180" : ""}
                      />
                    </button>
                  </div>
                  {open &&
                    items.map((t) => (
                      <label
                        key={t.id}
                        className="flex min-h-14 cursor-pointer items-center gap-3 border-t px-3 py-3 hover:bg-muted/40 has-disabled:cursor-default has-disabled:text-muted-foreground sm:gap-4 sm:px-5"
                      >
                        {imported.has(t.id) ? (
                          <input
                            type="checkbox"
                            checked
                            disabled
                            aria-label={t.title}
                            className={check}
                          />
                        ) : (
                          checkbox([t.id], t.title)
                        )}
                        <span className="flex-1">{t.title}</span>
                        {imported.has(t.id) ? (
                          <span className="flex items-center gap-1 text-xs font-medium text-emerald-800">
                            <Check size={14} />
                            Already added
                          </span>
                        ) : (
                          <span className={s.badge} data-tone={t.priority}>
                            {priorityNames[t.priority]}
                          </span>
                        )}
                      </label>
                    ))}
                </section>
              );
            })}
          </div>
          <div
            className={
              card +
              " sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-x-4 gap-y-1 p-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:px-5"
            }
          >
            <strong
              aria-live="polite"
              className="mr-auto flex items-center gap-2 text-primary"
            >
              <ClipboardCheck size={18} />
              {count(n)} selected
            </strong>
            <a href={back} className="flex min-h-11 items-center font-medium">
              Cancel
            </a>
            <button
              disabled={!n}
              className={ui.primary + " w-full sm:w-auto"}
              onClick={() => {
                warn("");
                show(true);
              }}
            >
              Review Selection ({n})
            </button>
          </div>
        </>
      )}
      {review && !n && !busy && (
        <Modal
          title="Already added"
          description="Another organizer has already added your selected tasks."
          close={() => show(false)}
        >
          <div className={d.buttons}>
            <button data-safe onClick={() => show(false)}>
              Back to Selection
            </button>
            <button className={d.confirm} onClick={viewTasks}>
              View Tasks
            </button>
          </div>
        </Modal>
      )}
      {review && (n > 0 || busy) && (
        <Modal
          title="Review selected tasks"
          description={
            "You’re about to add " + count(n) + " to your wedding checklist."
          }
          busy={busy}
          close={() => show(false)}
        >
          {taken > 0 && (
            <p role="status" className="mt-2 text-emerald-800">
              {count(taken)} already added. Review the remaining tasks.
            </p>
          )}
          <div className="my-4 max-h-[32dvh] divide-y overflow-auto rounded-xl border px-3">
            {starterGroups.map((group) => {
              const items = group.items.filter((t) => selected.includes(t.id));
              return items.length ? (
                <details key={group.name}>
                  <summary className="cursor-pointer py-3 font-medium">
                    {group.name} · {count(items.length)}
                  </summary>
                  <ul className="list-disc space-y-1 pb-3 pl-5 text-muted-foreground">
                    {items.map((t) => (
                      <li key={t.id}>{t.title}</li>
                    ))}
                  </ul>
                </details>
              ) : null;
            })}
          </div>
          <p className="rounded-lg bg-muted p-3">
            Tasks start in To Do, unassigned and without due dates. You can edit
            them after adding them.
          </p>
          {error && (
            <p role="alert" className="mt-3 text-destructive">
              {error}
            </p>
          )}
          <div className={d.buttons}>
            <button data-safe disabled={busy} onClick={() => show(false)}>
              Back to Selection
            </button>
            <button
              className={d.confirm}
              disabled={busy || !n}
              onClick={submit}
            >
              {busy ? (
                <>
                  <LoaderCircle size={16} className="inline animate-spin" />{" "}
                  Adding tasks…
                </>
              ) : error ? (
                "Try Again"
              ) : (
                "Add " + count(n)
              )}
            </button>
          </div>
        </Modal>
      )}
      {result && (
        <Modal
          title={result.added.length ? message : "Already added"}
          icon={<CheckCircle2 className="text-emerald-700" />}
          description={
            result.added.length
              ? "Your wedding checklist is ready. You can now assign tasks, set due dates and track progress."
              : "These tasks have already been added to your checklist."
          }
          close={viewTasks}
        >
          {!!result.added.length && !!result.alreadyAdded.length && (
            <p className="mt-3">
              {count(result.alreadyAdded.length)} already added by an organizer.
            </p>
          )}
          <div className={d.buttons}>
            <button onClick={() => window.location.assign("/dashboard")}>
              Back to Dashboard
            </button>
            <button className={d.confirm} onClick={viewTasks}>
              View Tasks
            </button>
          </div>
        </Modal>
      )}
      {leave && (
        <Modal
          title="Discard your selection?"
          description="Your selected tasks haven’t been added yet. Leaving this page will clear your selection."
          close={() => ask("")}
        >
          <div className={d.buttons}>
            <button data-safe onClick={() => ask("")}>
              Continue Selecting
            </button>
            <button
              className={d.danger}
              onClick={() => {
                leaving.current = true;
                window.location.assign(leave);
              }}
            >
              Discard Selection
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
