"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { ArrowLeft, Info } from "lucide-react";
import {
  taskCreate,
  priorities,
  priorityNames,
  unavailable,
  type Option,
  type TaskInput,
} from "@/lib/contracts/tasks";
import { redirectAfterSessionEnd, sessionEnded } from "../auth/session-sync";
import { useHydrated } from "../wedding/use-hydrated";
import { CoordinatorPicker } from "../events/coordinator-picker";
import { EventPicker } from "./event-picker";
import { Modal } from "../events/modal";
import ui from "../events/events.module.css";
import dialog from "../events/manage.module.css";
import s from "./tasks.module.css";

const optional = (
  <span className="font-normal text-muted-foreground">(optional)</span>
);
export function CreateTask({
  current,
  returnPage = 1,
  weddingId,
  timezone,
  categories,
}: {
  current: string;
  returnPage?: number;
  weddingId: string;
  timezone: string;
  categories: Option[];
}) {
  const hydrated = useHydrated();
  const listHref = returnPage > 1 ? "/tasks?page=" + returnPage : "/tasks";
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategory] = useState("");
  const [eventId, setEvent] = useState("");
  const [assigneeId, setAssignee] = useState<string>();
  const [dueDate, setDate] = useState("");
  const [priority, setPriority] = useState<TaskInput["priority"]>("MEDIUM");
  const [missingEvent, setMissingEvent] = useState(false);
  const [missingMember, setMissingMember] = useState(false);
  const [missingCategory, setMissingCategory] = useState(false);
  const [badTitle, setBadTitle] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [leave, setLeave] = useState("");
  const leaving = useRef(false);
  const attempt = useRef<{ body: string; key: string } | null>(null);
  const notice = useRef<HTMLParagraphElement>(null);
  const dirty = !!(
    title ||
    description ||
    categoryId ||
    eventId ||
    assigneeId ||
    dueDate ||
    priority !== "MEDIUM"
  );
  useEffect(() => {
    if (!dirty) return;
    function unload(e: BeforeUnloadEvent) {
      if (!leaving.current) e.preventDefault();
    }
    function ended() {
      leaving.current = true;
    }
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
      if (!busy) setLeave(a.href);
    }
    window.addEventListener("beforeunload", unload);
    window.addEventListener(sessionEnded, ended);
    document.addEventListener("click", guard, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener(sessionEnded, ended);
      document.removeEventListener("click", guard, true);
    };
  }, [dirty, busy]);
  useEffect(() => {
    if (!busy && error) notice.current?.focus();
  }, [busy, error]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError("");
    if (!title.trim()) {
      setBadTitle(true);
      document.getElementById("title")?.focus();
      return;
    }
    const parsed = taskCreate.safeParse({
      title,
      description: description.trim() || undefined,
      categoryId: categoryId || undefined,
      eventId: eventId || undefined,
      assigneeId,
      dueDate: dueDate || undefined,
      priority,
    });
    if (!parsed.success) {
      setError("Check your task details and due date.");
      return;
    }
    const body = JSON.stringify(parsed.data);
    if (attempt.current?.body !== body)
      attempt.current = { body, key: crypto.randomUUID() };
    setBusy(true);
    try {
      const response = await fetch("/api/v1/tasks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": attempt.current.key,
          "X-Expected-Account-Id": current,
          "X-Expected-Wedding-Id": weddingId,
        },
        body,
        signal: AbortSignal.timeout(20000),
      });
      if (response.status === 401 || response.status === 412)
        return redirectAfterSessionEnd("/access-check");
      if (response.status === 201) {
        try {
          sessionStorage.setItem("mmm:task-created", "1");
        } catch {
          /* Storage is optional. */
        }
        leaving.current = true;
        window.location.replace("/tasks");
        return;
      }
      if (response.status === 422) {
        const field = (await response.json()).error?.details?.[0]?.field;
        if (field === "eventId") setMissingEvent(true);
        else if (field === "assigneeId") setMissingMember(true);
        else if (field === "categoryId") setMissingCategory(true);
        else throw Error();
        requestAnimationFrame(() => document.getElementById(field)?.focus());
        return;
      }
      if (response.status === 429)
        setError(
          "Too many requests. Please try again in " +
            response.headers.get("Retry-After") +
            " seconds.",
        );
      else if (response.status === 409)
        setError("Check your task list before trying again.");
      else if (response.status === 403)
        setError("You need access to this wedding to create a task.");
      else throw Error();
    } catch {
      setError(
        "We couldn’t create your task. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto max-w-3xl">
      <a
        className="mb-5 inline-flex items-center gap-2 font-medium text-primary hover:underline"
        href={listHref}
      >
        <ArrowLeft size={16} />
        Back to Tasks
      </a>
      <h1>Create Task</h1>
      <p className="mt-1 mb-6 text-muted-foreground">
        Add a wedding preparation task and assign it to your team.
      </p>
      <form method="post" className={ui.form} onSubmit={submit}>
        <fieldset disabled={busy} className="min-w-0">
          <section>
            <h2>Task Details</h2>
            <label className={ui.field}>
              Task Title <span className="text-primary">*</span>
              <input
                id="title"
                aria-required
                aria-invalid={badTitle}
                maxLength={160}
                placeholder="Enter a task title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setBadTitle(false);
                }}
              />
              {badTitle && <small role="alert">Enter a task title.</small>}
            </label>
            <label className={ui.field}>
              Description {optional}
              <textarea
                rows={4}
                maxLength={2000}
                placeholder="Add details or instructions for this task…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <div className={ui.pair}>
              <label className={ui.field}>
                Category {optional}
                <select
                  id="categoryId"
                  className="mt-1.5 block h-11 w-full rounded-[9px] border border-[#d9cece] bg-white px-3 font-normal"
                  value={categoryId}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setMissingCategory(false);
                  }}
                >
                  <option value="">Uncategorized</option>
                  {categories.map((c) => (
                    <option
                      key={c.id}
                      value={c.id}
                      disabled={missingCategory && c.id === categoryId}
                    >
                      {c.name}
                    </option>
                  ))}
                </select>
                {missingCategory && (
                  <small role="alert">{unavailable.categoryId}</small>
                )}
              </label>
              <EventPicker
                timezone={timezone}
                value={eventId}
                invalid={missingEvent}
                onMissing={setMissingEvent}
                change={(id) => {
                  setEvent(id);
                  setMissingEvent(false);
                }}
              />
            </div>
          </section>
          <section>
            <h2>Assignment &amp; Schedule</h2>
            <div className={ui.pair}>
              <CoordinatorPicker
                task
                current={current}
                value={assigneeId}
                invalid={missingMember}
                onUnavailable={setMissingMember}
                onChange={(id) => {
                  setAssignee(id);
                  setMissingMember(false);
                }}
              />
              <label className={ui.field}>
                Due Date {optional}
                <input
                  type="date"
                  min="0001-01-01"
                  max="9999-12-31"
                  value={dueDate}
                  onChange={(e) => setDate(e.target.value)}
                />
                <small>Leave blank if this task has no deadline.</small>
              </label>
            </div>
            <fieldset className="min-w-0">
              <legend className="font-medium">Priority</legend>
              <div className={s.priority}>
                {priorities.map((p) => (
                  <button
                    type="button"
                    key={p}
                    aria-pressed={p === priority}
                    onClick={() => setPriority(p)}
                  >
                    {priorityNames[p]}
                  </button>
                ))}
              </div>
            </fieldset>
            <p className={ui.zone}>
              <Info size={17} />
              New tasks are created with To Do status.
            </p>
          </section>
        </fieldset>
        {error && (
          <p role="alert" ref={notice} tabIndex={-1} className={dialog.warning}>
            {error}{" "}
            <button type="submit" disabled={busy}>
              Retry
            </button>
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse items-stretch justify-end gap-3 border-t pt-6 sm:flex-row">
          <a
            href={listHref}
            className="rounded-lg border px-5 py-3 text-center font-medium"
          >
            Cancel
          </a>
          <button
            type="submit"
            className={ui.primary}
            disabled={
              !hydrated ||
              busy ||
              missingCategory ||
              missingMember ||
              missingEvent
            }
          >
            {busy ? "Creating Task…" : "Create Task"}
          </button>
        </div>
      </form>
      {leave && (
        <Modal
          title="Discard changes?"
          description="You have unsaved changes. If you leave now, your changes will be lost."
          close={() => setLeave("")}
        >
          <div className={dialog.buttons}>
            <button data-safe onClick={() => setLeave("")}>
              Keep Editing
            </button>
            <button
              className={dialog.danger}
              onClick={() => {
                leaving.current = true;
                window.location.assign(leave);
              }}
            >
              Discard Changes
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
