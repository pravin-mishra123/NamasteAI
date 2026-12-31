"use client";
import { useState } from "react";
import { DropdownMenu as Menu } from "radix-ui";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Ellipsis,
  Eye,
  Pencil,
  RotateCcw,
  Trash2,
  ArrowRightLeft,
} from "lucide-react";
import {
  priorityNames,
  statusNames,
  taskPath,
  taskTag,
  type TaskPatch,
  type TaskStatus,
} from "@/lib/contracts/tasks";
import type { TaskData } from "@/server/modules/tasks/service";
import { redirectAfterSessionEnd } from "../auth/session-sync";
import { Modal } from "../events/modal";
import { taskSuccess } from "./success";
import ui from "../events/events.module.css";
import d from "../events/manage.module.css";
import s from "./tasks.module.css";

type Action = "complete" | "reopen" | "delete" | "progress" | "todo";
export function TaskActions({
  task,
  current,
  weddingId,
  page,
  details = false,
  onMove,
}: {
  task: TaskData;
  current: string;
  weddingId: string;
  page: import("@/lib/contracts/tasks").Browse;
  details?: boolean;
  onMove?: (target?: TaskStatus) => void;
}) {
  const [confirmation, setConfirmation] = useState<{
    action: Action;
    title: string;
    tag: string;
  }>();
  const action = confirmation?.action;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<"actions" | "status">();
  const done = task.status === "COMPLETED";
  const path = "/tasks/" + task.id;
  const back = taskPath("/tasks", page);
  const view = taskPath(path, page);
  const edit = taskPath(path + "/edit", page);
  const states = {
    complete: [
      "Mark task as completed?",
      "Mark as Completed",
      "will be marked as completed. You can reopen it later.",
      "Task marked as completed.",
    ],
    reopen: [
      "Reopen task?",
      "Reopen Task",
      "will move back to In Progress.",
      "Task reopened successfully.",
    ],
    delete: [
      "Delete task?",
      "Delete Task",
      "will be removed. This action cannot be undone. The linked event and organizer will remain unchanged.",
      "Task deleted successfully.",
    ],
    progress: [
      "Start this task?",
      "Move to In Progress",
      "will move to In Progress.",
      "Task updated successfully.",
    ],
    todo: [
      "Move back to To Do?",
      "Move to To Do",
      "will return to To Do.",
      "Task updated successfully.",
    ],
  };
  const primary = done ? "reopen" : "complete";
  function choose(next: Action) {
    setSheet(undefined);
    setError("");
    setConfirmation({
      action: next,
      title: task.title,
      tag: taskTag(task.id, task.revision),
    });
  }
  async function save() {
    if (!confirmation || !action || busy) return;
    setBusy(true);
    setError("");
    const status: TaskPatch["status"] =
      action === "complete"
        ? "COMPLETED"
        : action === "todo"
          ? "TODO"
          : "IN_PROGRESS";
    try {
      const response = await fetch("/api/v1" + path, {
        method: action === "delete" ? "DELETE" : "PATCH",
        headers: {
          "Content-Type": "application/json",
          "If-Match": confirmation.tag,
          "X-Expected-Account-Id": current,
          "X-Expected-Wedding-Id": weddingId,
        },
        body: action === "delete" ? undefined : JSON.stringify({ status }),
        signal: AbortSignal.timeout(20000),
      });
      if (response.ok)
        return taskSuccess(
          states[action][3],
          details && action !== "delete" ? view : back,
        );
      const code = (await response.json()).error?.code;
      if (
        response.status === 401 ||
        response.status === 403 ||
        code === "PRECONDITION_FAILED"
      )
        return redirectAfterSessionEnd("/access-check");
      setError(
        response.status === 404
          ? "missing"
          : response.status === 412 || response.status === 409
            ? "changed"
            : "retry",
      );
    } catch {
      setError("retry");
    } finally {
      setBusy(false);
    }
  }
  function menu(kind: "actions" | "status") {
    const status = kind === "status";
    const label = status ? "Change status" : "Actions for " + task.title;
    const choices = status
      ? Object.entries(statusNames).map(([key, name]) => ({
          name,
          icon: key === task.status ? <Check /> : null,
          run: () => {
            if (key === task.status) setSheet(undefined);
            else
              choose(
                key === "TODO"
                  ? "todo"
                  : key === "COMPLETED"
                    ? "complete"
                    : "progress",
              );
          },
        }))
      : [
          ...(!details
            ? [
                {
                  name: "View Details",
                  icon: <Eye />,
                  run: () => window.location.assign(view),
                },
              ]
            : []),
          ...(!done
            ? [
                {
                  name: "Edit Task",
                  icon: <Pencil />,
                  run: () => window.location.assign(edit),
                },
              ]
            : []),
          ...(onMove && !done
            ? [
                {
                  name: "Move to",
                  icon: <ArrowRightLeft />,
                  run: () => {
                    setSheet(undefined);
                    onMove();
                  },
                },
              ]
            : []),
          {
            name: states[primary][1],
            icon: done ? <RotateCcw /> : <CheckCircle2 />,
            run: () => {
              if (!onMove) return choose(primary);
              setSheet(undefined);
              onMove(done ? "IN_PROGRESS" : "COMPLETED");
            },
          },
          {
            name: "Delete Task",
            icon: <Trash2 />,
            run: () => choose("delete"),
          },
        ];
    const trigger = (
      <button
        type="button"
        aria-label={label}
        className={status ? s.badge + " cursor-pointer" : d.trigger}
        data-tone={task.status}
      >
        {status ? (
          <>
            {statusNames[task.status]}{" "}
            <ChevronDown className="inline" size={15} />
          </>
        ) : (
          <Ellipsis size={19} />
        )}
      </button>
    );
    return (
      <>
        <div className="hidden sm:block">
          <Menu.Root>
            <Menu.Trigger asChild>{trigger}</Menu.Trigger>
            <Menu.Portal>
              <Menu.Content
                className={d.menu}
                align="end"
                sideOffset={6}
                collisionPadding={10}
              >
                {choices.map((c) => (
                  <Menu.Item
                    key={c.name}
                    className={
                      c.name === "Delete Task" ? "text-destructive" : ""
                    }
                    onSelect={c.run}
                  >
                    {c.icon}
                    {c.name}
                  </Menu.Item>
                ))}
              </Menu.Content>
            </Menu.Portal>
          </Menu.Root>
        </div>
        <div className="sm:hidden">
          <button
            type="button"
            className={(status ? s.badge : d.trigger) + " min-h-11 min-w-11"}
            data-tone={task.status}
            aria-label={label}
            onClick={() => setSheet(kind)}
          >
            {status ? (
              <>
                {statusNames[task.status]}{" "}
                <ChevronDown className="inline" size={15} />
              </>
            ) : (
              <Ellipsis size={19} />
            )}
          </button>
        </div>
        {sheet === kind && (
          <Modal
            title={status ? "Change status" : "Task actions"}
            description={task.title}
            close={() => setSheet(undefined)}
          >
            {choices.map((c) => (
              <button
                key={c.name}
                className={
                  "flex min-h-12 w-full items-center gap-3 border-b " +
                  (c.name === "Delete Task" ? "text-destructive" : "")
                }
                onClick={c.run}
              >
                {c.icon}
                {c.name}
              </button>
            ))}
          </Modal>
        )}
      </>
    );
  }
  return (
    <>
      {details && (
        <div className="flex flex-wrap items-center gap-3">
          {done ? (
            <span className={s.badge} data-tone="COMPLETED">
              Completed
            </span>
          ) : (
            menu("status")
          )}
          <span className={s.badge} data-tone={task.priority}>
            {priorityNames[task.priority]}
          </span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {details && (
          <>
            <button className={ui.primary} onClick={() => choose(primary)}>
              {done ? <RotateCcw size={16} /> : <CheckCircle2 size={16} />}
              {states[primary][1]}
            </button>
            {!done && (
              <a
                className="flex min-h-11 items-center gap-2 rounded-lg border bg-white px-4 text-sm font-medium"
                href={edit}
              >
                <Pencil size={16} /> Edit Task
              </a>
            )}
          </>
        )}
        {menu("actions")}
      </div>
      {confirmation && action && (
        <Modal
          title={states[action][0]}
          description={"“" + confirmation.title + "” " + states[action][2]}
          icon={
            action === "delete" ? (
              <Trash2 className="text-destructive" />
            ) : action === "reopen" ? (
              <RotateCcw />
            ) : (
              <CheckCircle2 />
            )
          }
          busy={busy}
          close={() => setConfirmation(undefined)}
        >
          {error && (
            <p className="mt-4 text-sm text-destructive" role="alert">
              {error === "missing"
                ? "This task is no longer available."
                : error === "changed"
                  ? "Another organizer updated this task. Refresh before trying again."
                  : "We couldn’t update this task. Please try again."}
            </p>
          )}
          <div className={d.buttons}>
            <button
              data-safe
              disabled={busy}
              onClick={() => setConfirmation(undefined)}
            >
              Cancel
            </button>
            {error === "missing" || error === "changed" ? (
              <button
                className={d.confirm}
                onClick={() =>
                  window.location.assign(
                    error === "missing" ? back : details ? view : back,
                  )
                }
              >
                {error === "missing" ? "Back to Tasks" : "Refresh"}
              </button>
            ) : (
              <button
                className={action === "delete" ? d.danger : d.confirm}
                disabled={busy}
                onClick={save}
              >
                {busy ? "Saving…" : error ? "Retry" : states[action][1]}
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
