import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Folder,
  UserRound,
} from "lucide-react";
import { readTask, taskCategories } from "@/server/modules/tasks/service";
import { taskPath, taskQuery } from "@/lib/contracts/tasks";
import { EventFrame, eventWorkspace } from "../events/frame";
import { roleName } from "../events/coordinator";
import { TaskActions } from "./actions";
import { Success } from "./success";
import { CreateTask } from "./create-task";

export type TaskRoute = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
};
export async function TaskPage({
  params,
  searchParams,
  edit,
}: TaskRoute & { edit?: boolean }) {
  const { user, wedding } = await eventWorkspace();
  const { id } = await params;
  const query = taskQuery.safeParse({ page: (await searchParams).page });
  const page = query.success ? query.data.page : 1;
  const task = await readTask(wedding, id);
  const back = taskPath("/tasks", page);
  const date = (value: string) =>
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "long",
      timeZone: wedding.timezone,
    }).format(new Date(value));
  const card = "rounded-2xl border bg-white p-5 shadow-sm sm:p-7";
  return (
    <EventFrame tasks user={user} wedding={wedding}>
      {task && edit ? (
        <CreateTask
          key={[user.id, wedding.id, id].join(":")}
          initial={task}
          current={user.id}
          weddingId={wedding.id}
          returnPage={page}
          timezone={wedding.timezone}
          categories={await taskCategories(wedding.id)}
        />
      ) : (
        <div className="mx-auto max-w-5xl space-y-5 [overflow-wrap:anywhere]">
          <Success />
          <a
            href={back}
            className="inline-flex items-center gap-2 text-sm font-medium text-primary"
          >
            <ArrowLeft size={16} />
            Back to Tasks
          </a>
          {!task ? (
            <h1>This task is no longer available.</h1>
          ) : (
            <>
              <header className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="w-full">{task.title}</h1>
                <TaskActions
                  details
                  task={task}
                  current={user.id}
                  weddingId={wedding.id}
                  page={page}
                />
              </header>
              <section className={card}>
                <h2>Description</h2>
                <p className="mt-3 whitespace-pre-wrap leading-relaxed text-muted-foreground">
                  {task.description || "No description added"}
                </p>
              </section>
              <section className={card}>
                <h2>Task Information</h2>
                <dl className="mt-5 grid gap-6 sm:grid-cols-2">
                  <div>
                    <dt className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                      <Folder size={16} /> Category
                    </dt>
                    <dd>{task.category || "Uncategorized"}</dd>
                  </div>
                  <div>
                    <dt className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                      <CalendarDays size={16} /> Linked Event
                    </dt>
                    <dd>
                      {task.event ? (
                        <a
                          className="text-primary underline underline-offset-4"
                          href={"/events/" + task.eventId}
                        >
                          {task.event}
                        </a>
                      ) : (
                        "No linked event"
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                      <UserRound size={16} /> Assigned To
                    </dt>
                    <dd>
                      {task.assignee ? (
                        <div className="flex items-center gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary font-semibold text-primary">
                            {task.assignee
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((w) => w[0])
                              .join("")
                              .toUpperCase()}
                          </span>
                          <div>
                            {task.assignee}
                            <p className="text-sm text-muted-foreground">
                              {task.assigneeRole &&
                                roleName({
                                  role: task.assigneeRole,
                                  isCreator: task.assigneeIsCreator === true,
                                })}
                            </p>
                          </div>
                        </div>
                      ) : (
                        "Unassigned"
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock size={16} /> Due Date
                    </dt>
                    <dd className={task.overdue ? "text-red-800" : ""}>
                      {task.dueAt ? date(task.dueAt) : "No due date"}{" "}
                      {task.overdue && (
                        <span className="rounded-full bg-red-50 px-2 py-1 text-xs">
                          Overdue
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>
              </section>
              <p className="text-sm text-muted-foreground">
                Created by {task.createdBy || "Organizer"} · Created on{" "}
                {date(task.createdAt)}
                {task.completedAt &&
                  " · Completed on " + date(task.completedAt)}
              </p>
            </>
          )}
        </div>
      )}
    </EventFrame>
  );
}
