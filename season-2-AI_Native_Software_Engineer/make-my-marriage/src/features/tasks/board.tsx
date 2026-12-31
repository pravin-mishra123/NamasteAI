"use client";
import {
  useState,
  useRef,
  useEffect,
  useTransition,
  type PointerEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  GripVertical,
  LoaderCircle,
  RotateCcw,
  UserRound,
  X,
} from "lucide-react";
import {
  boardColumns,
  statusNames,
  priorityNames,
  taskPath,
  taskTag,
  movement,
  matchesStatus,
  type TaskQuery,
  type TaskStatus,
} from "@/lib/contracts/tasks";
import type { TaskData } from "@/server/modules/tasks/service";
import { redirectAfterSessionEnd } from "../auth/session-sync";
import { Modal } from "../events/modal";
import { TaskActions } from "./actions";
import { showTaskSuccess } from "./success";
import d from "../events/manage.module.css";
import ui from "./tasks.module.css";
import s from "./board.module.css";

type Move = { task: TaskData; to: TaskStatus };
type Problem = { move: Move; kind: "changed" | "missing" | "retry" };
type Drag = { task: TaskData; x: number; y: number; target?: TaskStatus };
const previewLeft = (x: number) => `clamp(120px, ${x}px, 100vw - 120px)`;
const previewTop = (y: number) => Math.max(130, y);
function positionPreview(node: HTMLDivElement, x: number, y: number) {
  node.style.left = previewLeft(x);
  node.style.top = previewTop(y) + "px";
}
type Props = {
  data: TaskData[];
  current: string;
  weddingId: string;
  query: TaskQuery;
  timezone: string;
};
function destination(x: number, y: number) {
  const id = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-lane]")?.dataset.lane;
  return boardColumns.find((column) => column === id);
}
export function TaskBoard({
  data,
  current,
  weddingId,
  query,
  timezone,
}: Props) {
  const router = useRouter();
  const [active, select] = useState(
    (query.column && matchesStatus(query, query.column)
      ? query.column
      : undefined) ??
      boardColumns.find((status) => data.some((t) => t.status === status)) ??
      "TODO",
  );
  const [picker, pick] = useState<TaskData>();
  const [confirm, ask] = useState<Move>();
  const [problems, setProblems] = useState<Problem[]>([]);
  const problem = problems[0];
  function dismiss(id: string) {
    setProblems((items) => items.filter((item) => item.move.task.id !== id));
  }
  function report(item: Problem) {
    setProblems((items) => [
      ...items.filter((p) => p.move.task.id !== item.move.task.id),
      item,
    ]);
  }
  const dragged = useRef(false);
  const [saving, setSaving] = useState<string[]>([]);
  const [, transition] = useTransition();
  const [drag, showDrag] = useState<Drag>();
  const strip = useRef<HTMLDivElement>(null);
  const origin = useRef<Drag | undefined>(undefined);
  const pointer = useRef({ x: 0, y: 0 });
  const preview = useRef<HTMLDivElement>(null);
  const date = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: timezone,
  });
  const groups = boardColumns.map((status) => ({
    status,
    cards: data.filter((t) => t.status === status),
  }));
  const restricted =
    drag?.target && movement(drag.task.status, drag.target) === "restricted";
  const hint = restricted
    ? "Reopen this task before moving it to To Do."
    : drag?.target && drag.target !== drag.task.status
      ? "Drop to move to " + statusNames[drag.target]
      : "Drag to another column";

  async function save(move: Move) {
    const { task, to } = move;
    if (saving.includes(task.id)) return;
    ask(undefined);
    dismiss(task.id);
    setSaving((ids) => [...ids, task.id]);
    const release = () =>
      setSaving((ids) => ids.filter((id) => id !== task.id));
    try {
      const response = await fetch("/api/v1/tasks/" + task.id, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "If-Match": taskTag(task.id, task.revision),
          "X-Expected-Account-Id": current,
          "X-Expected-Wedding-Id": weddingId,
        },
        body: JSON.stringify({ status: to }),
        signal: AbortSignal.timeout(20000),
      });
      if (response.ok) {
        const visible = matchesStatus(query, to);
        const message =
          to === "COMPLETED"
            ? "Task marked as completed."
            : task.status === "COMPLETED"
              ? "Task reopened successfully."
              : "Task moved to " + statusNames[to] + ".";
        showTaskSuccess(
          message +
            (visible ? "" : " It no longer matches your current filters."),
        );
        transition(() => {
          if (visible) select(to);
          router.refresh();
          release();
        });
        return;
      }
      const code = (await response.json()).error?.code;
      if (
        response.status === 401 ||
        response.status === 403 ||
        code === "PRECONDITION_FAILED"
      )
        return redirectAfterSessionEnd("/access-check");
      report({
        move,
        kind:
          response.status === 404
            ? "missing"
            : response.status === 412 || response.status === 409
              ? "changed"
              : "retry",
      });
    } catch {
      report({ move, kind: "retry" });
    }
    release();
  }
  function move(task: TaskData, to?: TaskStatus) {
    if (saving.includes(task.id)) return;
    if (!to) {
      pick(task);
      return;
    }
    pick(undefined);
    const action = movement(task.status, to);
    if (action === "restricted") {
      pick(task);
      return;
    }
    if (action === "direct") void save({ task, to });
    else if (action === "complete" || action === "reopen") ask({ task, to });
  }
  function pointerMove(e: PointerEvent<HTMLElement>) {
    const start = origin.current;
    if (
      !start ||
      !e.isPrimary ||
      start.task.id !== e.currentTarget.dataset.task
    )
      return;
    const { clientX: x, clientY: y } = e;
    if (!dragged.current && Math.hypot(x - start.x, y - start.y) < 6) return;
    dragged.current = true;
    // Moving the preview within a lane shouldn't rerender every task.
    pointer.current = { x, y };
    const target = destination(x, y);
    if (!drag || drag.target !== target)
      showDrag({ task: start.task, x, y, target });
    if (preview.current) positionPreview(preview.current, x, y);
  }
  function cancel() {
    origin.current = undefined;
    showDrag(undefined);
  }
  const dragging = !!drag;
  useEffect(() => {
    if (!dragging) return;
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") cancel();
    }
    window.addEventListener("keydown", escape);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("blur", cancel);
    };
  }, [dragging]);
  useEffect(() => {
    const board = strip.current;
    if (!board || !dragging) return;
    const interval = setInterval(() => {
      const { x, y } = pointer.current;
      const rect = board.getBoundingClientRect();
      const dx = x < rect.left + 35 ? -14 : x > rect.right - 35 ? 14 : 0;
      const dy = y < 52 ? -14 : y > innerHeight - 52 ? 14 : 0;
      if (document.elementFromPoint(x, y)?.closest("[data-mobile-drop]"))
        return;
      if (dx) board.scrollLeft += dx;
      if (dy) window.scrollBy(0, dy);
      if (dx || dy) {
        const target = destination(x, y);
        showDrag((prev) =>
          prev && prev.target !== target ? { ...prev, target } : prev,
        );
      }
    }, 24);
    return () => clearInterval(interval);
  }, [dragging]);
  const reopening = confirm?.to === "IN_PROGRESS";
  return (
    <div className={s.board}>
      <div className={s.tabs} role="group" aria-label="Task status">
        {groups.map(({ status, cards }) => (
          <button
            key={status}
            data-lane={status}
            data-hover={drag?.target === status}
            aria-pressed={active === status}
            onClick={() => select(status)}
          >
            {statusNames[status]} ({cards.length})
          </button>
        ))}
      </div>
      <div ref={strip} className={s.strip} data-dragging={dragging}>
        {groups.map(({ status, cards }) => (
          <section
            className={s.lane}
            key={status}
            data-lane={status}
            aria-label={statusNames[status]}
            data-active={active === status}
            data-drop={
              drag?.target === status && drag.task.status !== status
                ? restricted
                  ? "blocked"
                  : "allowed"
                : undefined
            }
          >
            <h2>
              <i />
              {statusNames[status]} <span>{cards.length}</span>
            </h2>
            {!cards.length && (
              <div className={s.empty}>
                <CheckCircle2 />
                <strong>
                  {!matchesStatus(query, status)
                    ? "Hidden by filters"
                    : status === "COMPLETED"
                      ? "No completed tasks yet"
                      : status === "TODO"
                        ? "Nothing to do"
                        : "No tasks in progress"}
                </strong>
                <p>
                  {!matchesStatus(query, status)
                    ? "Adjust your filters to see these tasks."
                    : statusNames[status] + " tasks will appear here."}
                </p>
              </div>
            )}
            {cards.map((task) => {
              const busy = saving.includes(task.id);
              const done = status === "COMPLETED";
              const when = done ? task.completedAt : task.dueAt;
              return (
                <article
                  key={task.id}
                  className={s.card}
                  data-task={task.id}
                  aria-busy={busy}
                  data-source={drag?.task.id === task.id}
                  onPointerDown={(e) => {
                    if (
                      !e.isPrimary ||
                      e.button !== 0 ||
                      !e.currentTarget.contains(e.target as Node)
                    )
                      return;
                    dragged.current = false;
                    const control = (e.target as Element).closest("a,button");
                    if (busy || (control && !control.matches("a,[data-grip]")))
                      return;
                    // Capture on the link or grip itself to preserve ordinary clicks.
                    (control ?? e.currentTarget).setPointerCapture(e.pointerId);
                    origin.current = { task, x: e.clientX, y: e.clientY };
                  }}
                  onPointerMove={pointerMove}
                  onLostPointerCapture={cancel}
                  onPointerCancel={cancel}
                  onPointerUp={(e) => {
                    const start = origin.current;
                    if (!e.isPrimary || start?.task.id !== task.id) return;
                    const target = destination(e.clientX, e.clientY);
                    cancel();
                    if (dragged.current && target) move(start.task, target);
                  }}
                  onClickCapture={(e) => {
                    if (
                      dragged.current &&
                      e.detail &&
                      e.currentTarget.contains(e.target as Node)
                    ) {
                      e.preventDefault();
                      e.stopPropagation();
                    }
                  }}
                >
                  <header>
                    <button
                      className={s.grip}
                      aria-label={"Move " + task.title}
                      disabled={busy}
                      data-grip
                      onClick={() => pick(task)}
                    >
                      <GripVertical size={18} />
                    </button>
                    <a
                      href={taskPath("/tasks/" + task.id, {
                        ...query,
                        column: status,
                      })}
                      draggable={false}
                      title={task.title}
                    >
                      {task.title}
                    </a>
                    {busy ? (
                      <LoaderCircle
                        className="animate-spin"
                        aria-label="Saving"
                      />
                    ) : (
                      <TaskActions
                        task={task}
                        page={{ ...query, column: status }}
                        current={current}
                        weddingId={weddingId}
                        onMove={(to) => move(task, to)}
                      />
                    )}
                  </header>
                  {task.description && (
                    <p className={s.description}>{task.description}</p>
                  )}
                  <div className={s.tags}>
                    <span>{task.category ?? "Uncategorized"}</span>
                    <span className={ui.badge} data-tone={task.priority}>
                      {priorityNames[task.priority]}
                    </span>
                  </div>
                  {task.event && (
                    <p className={s.event}>
                      <CalendarDays size={15} />
                      {task.event}
                    </p>
                  )}
                  <footer>
                    <span data-overdue={task.overdue} data-done={done}>
                      {done ? <CheckCircle2 size={15} /> : <Clock size={15} />}
                      {done
                        ? "Completed"
                        : task.overdue
                          ? "Overdue"
                          : when
                            ? "Due"
                            : "No due date"}
                      {when && " " + date.format(new Date(when))}
                    </span>
                    <span>
                      {task.assignee ? (
                        <b>
                          {task.assignee
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((n) => n[0])
                            .join("")
                            .toUpperCase()}
                        </b>
                      ) : (
                        <UserRound size={15} />
                      )}
                      {task.assignee ?? "Unassigned"}
                      {task.assigneeId === current ? " (You)" : ""}
                    </span>
                  </footer>
                </article>
              );
            })}
          </section>
        ))}
      </div>
      {drag && (
        <div className={s.targets} data-mobile-drop aria-hidden="true">
          {boardColumns.map((status) => (
            <span
              key={status}
              data-lane={status}
              data-hover={drag.target === status}
              data-blocked={movement(drag.task.status, status) === "restricted"}
            >
              {statusNames[status]}
            </span>
          ))}
        </div>
      )}
      {drag && (
        <div
          className={s.ghost}
          ref={preview}
          style={{ left: previewLeft(drag.x), top: previewTop(drag.y) }}
          data-blocked={!!restricted}
        >
          <strong>{drag.task.title}</strong>
          <span role="status">{hint}</span>
        </div>
      )}
      {picker && (
        <Modal
          title="Move Task"
          description={picker.title}
          close={() => pick(undefined)}
        >
          {picker.status === "COMPLETED" && (
            <p className="mt-3 text-sm text-muted-foreground">
              Reopen this task before moving it to To Do.
            </p>
          )}
          <div className="mt-4">
            {boardColumns.map((status) => {
              const reason = movement(picker.status, status);
              return (
                <button
                  className="flex min-h-12 w-full items-center justify-between border-b px-2 text-left hover:bg-muted disabled:text-muted-foreground"
                  key={status}
                  disabled={reason === "unchanged" || reason === "restricted"}
                  onClick={() => move(picker, status)}
                >
                  {statusNames[status]}
                  {reason === "unchanged" && <Check size={16} />}
                  {reason === "restricted" && <small>Reopen first</small>}
                </button>
              );
            })}
          </div>
          <button
            className="mt-3 min-h-11 w-full font-semibold text-primary"
            onClick={() => pick(undefined)}
          >
            Cancel
          </button>
        </Modal>
      )}
      {confirm && (
        <Modal
          title={reopening ? "Reopen task?" : "Mark task as completed?"}
          description={
            "“" +
            confirm.task.title +
            "” " +
            (reopening
              ? "will move back to In Progress."
              : "will be marked as completed. You can reopen it later.")
          }
          icon={reopening ? <RotateCcw /> : <CheckCircle2 />}
          close={() => ask(undefined)}
        >
          <div className={d.buttons + " " + s.buttons}>
            <button data-safe onClick={() => ask(undefined)}>
              Cancel
            </button>
            <button className={d.confirm} onClick={() => save(confirm)}>
              {reopening ? "Reopen Task" : "Mark as Completed"}
            </button>
          </div>
        </Modal>
      )}
      {problem &&
        !confirm &&
        !picker &&
        (problem.kind === "retry" ? (
          <div className={s.failure} role="alert">
            <span>
              Couldn’t move “{problem.move.task.title}”. Check your connection
              and try again.
              {problems.length > 1 && ` (${problems.length} failed moves)`}
            </span>
            <button onClick={() => save(problem.move)}>Retry</button>
            <button
              aria-label="Dismiss"
              onClick={() => dismiss(problem.move.task.id)}
            >
              <X size={18} />
            </button>
          </div>
        ) : (
          <Modal
            title={
              problem.kind === "missing"
                ? "This task is no longer available"
                : "This task has changed"
            }
            description={`Refresh the board to see the latest tasks before retrying “${problem.move.task.title}”.`}
            close={() => dismiss(problem.move.task.id)}
          >
            <div className={d.buttons + " " + s.buttons}>
              <button data-safe onClick={() => dismiss(problem.move.task.id)}>
                Cancel
              </button>
              <button
                className={d.confirm}
                onClick={() => {
                  dismiss(problem.move.task.id);
                  router.refresh();
                }}
              >
                Refresh Board
              </button>
            </div>
          </Modal>
        ))}
    </div>
  );
}
