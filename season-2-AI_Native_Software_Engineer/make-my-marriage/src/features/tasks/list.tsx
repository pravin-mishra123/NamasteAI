import { TaskActions } from "./actions";
import { taskPath, type TaskQuery } from "@/lib/contracts/tasks";
import Image from "next/image";
import { Plus, Clock, ChevronLeft, ChevronRight } from "lucide-react";
import { priorityNames, statusNames } from "@/lib/contracts/tasks";
import type { listTasks } from "@/server/modules/tasks/service";
import { Success } from "./success";
import ui from "../events/events.module.css";
import s from "./tasks.module.css";

export function TaskList({
  data,
  query,
  pagination,
  current,
  weddingId,
  timezone,
}: Awaited<ReturnType<typeof listTasks>> & {
  current: string;
  query?: TaskQuery;
  weddingId: string;
  timezone: string;
}) {
  const { page, limit, total, totalPages } = pagination;
  const context = query ?? page;
  const createHref = taskPath("/tasks/new", context);
  const date = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: timezone,
  });
  const start = (page - 1) * limit;
  return (
    <>
      {!query && <Success />}
      {!query && (
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1>Tasks &amp; Checklist</h1>
            <p className="mt-1 text-muted-foreground">
              Organize your wedding preparations and keep everyone on track.
            </p>
          </div>
          <a href={createHref} className={ui.primary}>
            <Plus size={18} />
            Add Task
          </a>
        </header>
      )}
      {!total ? (
        <section className={ui.empty}>
          <Image
            priority
            src="/task-checklist.jpg"
            alt=""
            width={196}
            height={196}
            className="mb-4 rounded-2xl"
          />
          <h2>Let’s start your wedding checklist</h2>
          <p className="mt-2 mb-6 max-w-sm text-muted-foreground">
            Create your first task, assign responsibilities and keep your
            wedding preparations organized.
          </p>
          <a className={ui.primary} href={createHref}>
            <Plus size={18} />
            Create Your First Task
          </a>
        </section>
      ) : (
        <div className={s.panel}>
          <table className={s.table} aria-label="Wedding tasks">
            <thead>
              <tr>
                {[
                  "Task",
                  "Category",
                  "Linked Event",
                  "Assigned To",
                  "Due Date",
                  "Priority",
                  "Status",
                  "Actions",
                ].map((label) => (
                  <th scope="col" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((t) => (
                <tr key={t.id}>
                  <th scope="row">
                    <a
                      className="hover:underline"
                      href={taskPath("/tasks/" + t.id, context)}
                    >
                      <strong>{t.title}</strong>
                    </a>
                    {t.description && (
                      <p
                        title={t.description}
                        className="mt-1 truncate text-xs font-normal text-muted-foreground"
                      >
                        {t.description}
                      </p>
                    )}
                  </th>
                  <td data-label="Category">{t.category ?? "Uncategorized"}</td>
                  <td data-label="Linked event">{t.event ?? "No event"}</td>
                  <td data-label="Assigned to">
                    {t.assignee ? (
                      <span className="inline-flex items-center gap-2">
                        <span
                          aria-hidden
                          className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-primary"
                        >
                          {t.assignee
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((word) => Array.from(word)[0])
                            .join("")
                            .toUpperCase()}
                        </span>
                        <span>
                          {t.assignee}
                          {t.assigneeId === current ? " (You)" : ""}
                        </span>
                      </span>
                    ) : (
                      "Unassigned"
                    )}
                  </td>
                  <td data-label="Due date">
                    {t.dueAt ? (
                      <time
                        dateTime={t.dueAt}
                        className={t.overdue ? "font-medium text-red-800" : ""}
                      >
                        {t.overdue && (
                          <span className="flex items-center gap-1 text-xs">
                            <Clock size={13} />
                            Overdue
                          </span>
                        )}
                        {date.format(new Date(t.dueAt))}
                      </time>
                    ) : (
                      "No due date"
                    )}
                  </td>
                  <td data-label="Priority">
                    <span className={s.badge} data-tone={t.priority}>
                      {priorityNames[t.priority]}
                    </span>
                  </td>
                  <td data-label="Status">
                    <span className={s.badge} data-tone={t.status}>
                      {statusNames[t.status]}
                    </span>
                  </td>
                  <td className={s.actions}>
                    <TaskActions
                      current={current}
                      weddingId={weddingId}
                      page={context}
                      task={t}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <nav aria-label="Task pages" className={s.pages}>
            <span>
              Showing {start + 1}–{start + data.length} of {total}{" "}
              {total === 1 ? "task" : "tasks"}
            </span>
            <div>
              <a
                aria-disabled={page === 1}
                href={
                  page > 1
                    ? taskPath("/tasks", { ...query, page: page - 1, limit })
                    : undefined
                }
              >
                <ChevronLeft size={15} />
                Previous
              </a>
              <span
                aria-current="page"
                className="rounded-md bg-primary px-3 py-2 text-white"
              >
                {page}
              </span>
              <a
                aria-disabled={page >= totalPages}
                href={
                  page < totalPages
                    ? taskPath("/tasks", { ...query, page: page + 1, limit })
                    : undefined
                }
              >
                Next
                <ChevronRight size={15} />
              </a>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
