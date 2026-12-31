import Link from "next/link";
import {
  ClipboardCheck,
  ChevronRight,
  TriangleAlert,
  Plus,
  ArrowRight,
  UserRound,
} from "lucide-react";
import { statusNames, priorityNames } from "@/lib/contracts/tasks";
import type { taskSummary } from "@/server/modules/tasks/service";
import ui from "../events/events.module.css";
import s from "./tasks.module.css";

export function TaskProgress({
  summary,
}: {
  summary: Awaited<ReturnType<typeof taskSummary>> | null;
}) {
  const add = (
    <Link prefetch={false} href="/tasks/new" className={ui.primary}>
      <Plus size={17} />
      Add Task
    </Link>
  );
  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 font-serif text-2xl">
          <ClipboardCheck className="text-primary" />
          Tasks &amp; Checklist
        </h2>
        <p className="mt-1 text-muted-foreground">
          Keep track of your wedding preparations.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Link
          prefetch={false}
          href="/tasks"
          className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline"
        >
          View All Tasks <ArrowRight size={16} />
        </Link>
        {!!summary?.total && add}
      </div>
    </div>
  );
  const panel = "rounded-2xl border bg-white p-4 shadow-sm sm:p-6";
  if (!summary || !summary.total)
    return (
      <section className="space-y-4">
        {header}
        <div className={panel + " text-center"}>
          {summary ? (
            <>
              <ClipboardCheck size={36} className="mx-auto mb-3 text-primary" />
              <h3 className="font-serif text-xl">
                Start planning your wedding tasks
              </h3>
              <p className="my-3 text-muted-foreground">
                Create your first task or choose from our suggested wedding
                checklist.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <Link
                  prefetch={false}
                  className={ui.primary}
                  href="/tasks/starter"
                >
                  Browse Starter Checklist
                </Link>
                <Link
                  prefetch={false}
                  href="/tasks/new"
                  className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary"
                >
                  <Plus size={17} /> Add Task
                </Link>
              </div>
            </>
          ) : (
            <p role="alert">
              We couldn’t load task progress.{" "}
              <Link
                prefetch={false}
                href="/dashboard"
                className="text-primary underline"
              >
                Try again
              </Link>
            </p>
          )}
        </div>
      </section>
    );
  const { total, totals, overdue, percent, upcoming } = summary;
  const metrics = [
    ["Total Tasks", total, "", "bg-[#f7f4f1] col-span-2 sm:col-span-1"],
    ["To Do", totals.TODO, "?status=TODO", "bg-stone-50 text-stone-700"],
    [
      "In Progress",
      totals.IN_PROGRESS,
      "?status=IN_PROGRESS",
      "bg-blue-50 text-blue-800",
    ],
    [
      "Completed",
      totals.COMPLETED,
      "?status=COMPLETED",
      "bg-emerald-50 text-emerald-800",
    ],
    ["Overdue", overdue, "?due=overdue", "bg-red-50 text-red-800"],
  ] as const;
  return (
    <section className="space-y-4">
      {header}
      <div className={panel}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 lg:gap-4">
          {metrics.map(([name, value, path, tone]) => (
            <Link
              prefetch={false}
              key={name}
              href={"/tasks" + path}
              className={
                "rounded-xl border border-black/5 p-3 font-medium hover:border-primary lg:p-4 " +
                tone
              }
            >
              {name}
              <strong className="mt-1 block text-2xl">{value}</strong>
            </Link>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap justify-between gap-1">
          <strong className="text-primary">{percent}% completed</strong>
          <span className="text-muted-foreground">
            {totals.COMPLETED} of {total} tasks completed
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Task completion"
          aria-valuenow={percent}
          className="mt-2 h-2.5 overflow-hidden rounded-full bg-secondary"
        >
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: percent + "%" }}
          />
        </div>
        {overdue > 0 && (
          <Link
            prefetch={false}
            href="/tasks?due=overdue"
            className="mt-5 flex flex-wrap items-center gap-2 rounded-xl bg-red-50 p-3 text-red-800"
          >
            <TriangleAlert size={17} />
            {overdue} {overdue === 1 ? "task is" : "tasks are"} overdue
            <strong className="ml-auto">View overdue tasks →</strong>
          </Link>
        )}
      </div>
      <div className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif text-xl">Upcoming Tasks</h3>
          <span className="text-muted-foreground">Next 7 days</span>
        </div>
        {!upcoming.length && (
          <p className="mt-3 text-muted-foreground">
            No upcoming deadlines this week.
          </p>
        )}
        <div className="mt-3 divide-y">
          {upcoming.map((t) => (
            <Link
              prefetch={false}
              key={t.id}
              href={"/tasks/" + t.id}
              className="flex flex-wrap items-center gap-2 py-3 [overflow-wrap:anywhere] hover:text-primary lg:grid lg:grid-cols-[2fr_1fr_100px_85px_100px_20px] lg:justify-items-start"
            >
              <strong className="w-full font-medium">{t.title}</strong>
              <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                <UserRound size={15} className="shrink-0" />
                {t.assignee ?? "Unassigned"}
              </span>
              <span>{t.when}</span>
              <span className={s.badge} data-tone={t.priority}>
                {priorityNames[t.priority]}
              </span>
              <span className={s.badge} data-tone={t.status}>
                {statusNames[t.status]}
              </span>
              <ChevronRight size={16} className="ml-auto" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
