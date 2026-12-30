"use client";
import { redirect } from "next/navigation";
import { useState, useEffect, useRef, type FormEvent } from "react";
import type { TaskData } from "@/server/modules/tasks/service";
import {
  taskTag,
  taskPath,
  statusNames,
  type TaskPatch,
} from "@/lib/contracts/tasks";
import { taskSuccess } from "./success";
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
  initial,
  returnPage = 1,
  weddingId,
  timezone,
  categories,
}: {
  current: string;
  initial?: TaskData;
  returnPage?: number;
  weddingId: string;
  timezone: string;
  categories: Option[];
}) {
  const hydrated = useHydrated();
  // Keep the saved revision and values together through server refreshes.
  const [task] = useState(initial);
  const stale = task && initial && initial.revision !== task.revision;
  const [originalDate] = useState(() =>
    task?.dueAt
      ? new Intl.DateTimeFormat("sv-SE", { timeZone: timezone }).format(
          new Date(task.dueAt),
        )
      : "",
  );
  const listHref = taskPath(task ? "/tasks/" + task.id : "/tasks", returnPage);
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [categoryId, setCategory] = useState(task?.categoryId ?? "");
  const [eventId, setEvent] = useState(task?.eventId ?? "");
  const [assigneeId, setAssignee] = useState(task?.assigneeId);
  const [dueDate, setDate] = useState(originalDate);
  const [priority, setPriority] = useState<TaskInput["priority"]>(
    task?.priority ?? "MEDIUM",
  );
  const [status, setStatus] = useState<TaskData["status"]>(
    task?.status ?? "TODO",
  );
  const [confirmCompletion, setConfirmCompletion] = useState(false);
  const beforeCompletion = useRef(status);
  function cancelCompletion() {
    setStatus(beforeCompletion.current);
    setConfirmCompletion(false);
  }
  const [conflict, setConflict] = useState("");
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
  const patch: TaskPatch = {};
  if (title !== (task?.title ?? "")) patch.title = title.trim();
  if (description !== (task?.description ?? ""))
    patch.description = description.trim() || null;
  if (categoryId !== (task?.categoryId ?? ""))
    patch.categoryId = categoryId || null;
  if (eventId !== (task?.eventId ?? "")) patch.eventId = eventId || null;
  if (assigneeId !== task?.assigneeId) patch.assigneeId = assigneeId || null;
  if (dueDate !== originalDate) patch.dueDate = dueDate || null;
  if (priority !== (task?.priority ?? "MEDIUM")) patch.priority = priority;
  if (status !== (task?.status ?? "TODO")) patch.status = status;
  const dirty = Object.keys(patch).length > 0;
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
    if (busy || stale || (task && !dirty)) return;
    await save(false);
  }
  async function save(confirmed: boolean) {
    if (busy || stale) return;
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
    if (!confirmed && patch.status === "COMPLETED") {
      setConfirmCompletion(true);
      return;
    }
    setConfirmCompletion(false);
    const body = JSON.stringify(task ? patch : parsed.data);
    if (attempt.current?.body !== body)
      attempt.current = { body, key: crypto.randomUUID() };
    setBusy(true);
    try {
      const response = await fetch(
        "/api/v1/tasks" + (task ? "/" + task.id : ""),
        {
          method: task ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
            ...(task
              ? { "If-Match": taskTag(task.id, task.revision) }
              : { "Idempotency-Key": attempt.current.key }),
            "X-Expected-Account-Id": current,
            "X-Expected-Wedding-Id": weddingId,
          },
          body,
          signal: AbortSignal.timeout(20000),
        },
      );
      if (
        response.status === 412 &&
        task &&
        (await response.json()).error.code === "TASK_CHANGED"
      ) {
        setConflict("changed");
        return;
      }
      if (response.status === 401 || response.status === 412)
        return redirectAfterSessionEnd("/access-check");
      if (task && (response.status === 404 || response.status === 409)) {
        setConflict(response.status === 404 ? "missing" : "changed");
        return;
      }
      if (response.ok) {
        leaving.current = true;
        return taskSuccess(
          task ? "Task updated successfully." : "Task created successfully.",
          task ? listHref : "/tasks",
        );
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
        "We couldn’t save your task. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  // Only redirect an editor opened on an already completed task. A refresh
  // must keep the original form mounted so the organizer can recover edits.
  if (task?.status === "COMPLETED") redirect(listHref);
  return (
    <div className="mx-auto max-w-3xl">
      <a
        className="mb-5 inline-flex items-center gap-2 font-medium text-primary hover:underline"
        href={listHref}
      >
        <ArrowLeft size={16} />
        {task ? "Back to Task Details" : "Back to Tasks"}
      </a>
      <h1>{task ? "Edit Task" : "Create Task"}</h1>
      <p className="mt-1 mb-6 text-muted-foreground">
        {task
          ? "Update task details and keep your wedding preparations on track."
          : "Add a wedding preparation task and assign it to your team."}
      </p>
      {stale && (
        <div
          role="alert"
          className="sticky top-3 z-10 mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          {initial.status === "COMPLETED"
            ? "Another organizer completed this task."
            : "Another organizer updated this task."}{" "}
          Your draft is still here. Copy any changes you want to keep before
          reloading.{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => setConflict("changed")}
          >
            Reload Latest Task
          </button>
        </div>
      )}
      <form method="post" className={ui.form} onSubmit={submit}>
        <fieldset disabled={busy} className="min-w-0">
          <section>
            <h2>Task Details</h2>
            <label className={ui.field}>
              Task Title{" "}
              <span className="float-right text-xs text-muted-foreground">
                {title.length} / 160
              </span>{" "}
              <span className="text-primary">*</span>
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
              <span className="float-right text-xs text-muted-foreground">
                {description.length} / 2,000
              </span>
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
                original={
                  task?.eventId && task.event
                    ? { id: task.eventId, name: task.event }
                    : undefined
                }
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
            {task ? (
              <label className={ui.field}>
                Status
                <select
                  className="mt-2 block h-11 w-full rounded-lg border bg-white px-3"
                  value={status}
                  onChange={(e) => {
                    if (e.target.value === "COMPLETED")
                      beforeCompletion.current = status;
                    setStatus(e.target.value as TaskData["status"]);
                  }}
                >
                  {Object.entries(statusNames).map(([k, name]) => (
                    <option key={k} value={k}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className={ui.zone}>
                <Info size={17} />
                New tasks are created with To Do status.
              </p>
            )}
          </section>
        </fieldset>
        {error && !stale && (
          <p role="alert" ref={notice} tabIndex={-1} className={dialog.warning}>
            {error}{" "}
            <button type="submit" disabled={busy}>
              Retry
            </button>
          </p>
        )}
        <div className="mt-6 flex flex-col items-stretch justify-end gap-3 border-t pt-6 sm:flex-row">
          <a
            href={listHref}
            className="hidden rounded-lg border px-5 py-3 text-center font-medium sm:block"
          >
            Cancel
          </a>
          <button
            type="submit"
            className={ui.primary}
            disabled={
              !hydrated ||
              stale ||
              (!!task && !dirty) ||
              busy ||
              missingCategory ||
              missingMember ||
              missingEvent
            }
          >
            {task
              ? busy
                ? "Saving…"
                : "Save Changes"
              : busy
                ? "Creating Task…"
                : "Create Task"}
          </button>
          <a
            href={listHref}
            className="rounded-lg border px-5 py-3 text-center font-medium sm:hidden"
          >
            Cancel
          </a>
        </div>
      </form>
      {confirmCompletion && !stale && (
        <Modal
          title="Mark task as completed?"
          description={`“${title.trim()}” will be marked as completed. You can reopen it later.`}
          close={cancelCompletion}
        >
          <div className={dialog.buttons}>
            <button data-safe onClick={cancelCompletion}>
              Cancel
            </button>
            <button className={dialog.confirm} onClick={() => save(true)}>
              Mark as Completed
            </button>
          </div>
        </Modal>
      )}
      {conflict && (
        <Modal
          title={
            conflict === "missing"
              ? "This task is no longer available"
              : "This task has changed"
          }
          description={
            conflict === "missing"
              ? "Leaving will discard your unsaved changes."
              : "Another organizer updated this task. Reloading will discard your unsaved changes."
          }
          close={() => setConflict("")}
        >
          <div className={dialog.buttons}>
            <button data-safe onClick={() => setConflict("")}>
              Keep Editing
            </button>
            <button
              className={dialog.confirm}
              onClick={() => {
                leaving.current = true;
                if (conflict === "missing")
                  window.location.assign(taskPath("/tasks", returnPage));
                else if (initial?.status === "COMPLETED")
                  window.location.replace(listHref);
                else window.location.reload();
              }}
            >
              {conflict === "missing" ? "Back to Tasks" : "Reload Latest Task"}
            </button>
          </div>
        </Modal>
      )}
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
