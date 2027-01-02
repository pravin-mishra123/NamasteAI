import { Suspense } from "react";
import { Temporal } from "@js-temporal/polyfill";
import { ArrowLeft } from "lucide-react";
import { EventFrame, eventWorkspace } from "@/features/events/frame";
import { ExpenseHeader } from "@/features/expenses/header";
import { ExpenseNotice } from "@/features/expenses/notice";
import { Analytics, SummaryLoading } from "@/features/expenses/analytics";
import { DateFilter } from "@/features/expenses/date-filter";
import {
  reportQuery,
  reportPath,
  type ExpenseParams,
} from "@/lib/contracts/expenses";
import s from "@/features/expenses/analytics.module.css";
export const metadata = {
  title: "Expense Analytics",
  robots: { index: false, follow: false },
};
export default async function Report({
  searchParams,
}: {
  searchParams: Promise<ExpenseParams>;
}) {
  const { user, wedding } = await eventWorkspace();
  const q = reportQuery(await searchParams);
  const source = reportPath(q);
  const parent = q?.breakdown
    ? { ...q, breakdown: undefined }
    : { ...q, categoryId: undefined, eventId: undefined };
  return (
    <EventFrame expenses user={user} wedding={wedding}>
      <ExpenseNotice weddingId={wedding.id} />
      <ExpenseHeader analytics query={{ source, page: 1, limit: 10 }} />
      <div className={s.report}>
        {!q ? (
          <div role="alert" className={s.empty}>
            Check the dates and expense filters.
            <a href={reportPath()}>Reset to All Time</a>
          </div>
        ) : (
          <>
            {(q.breakdown || q.categoryId || q.eventId) && (
              <a
                href={reportPath(parent)}
                className="flex w-fit items-center gap-2"
              >
                <ArrowLeft size={16} />
                Back to Analytics
              </a>
            )}
            <div className={s.row}>
              <div>
                <h2>
                  {q.breakdown
                    ? "Spending by " +
                      (q.breakdown === "categories" ? "Category" : "Event")
                    : "Expense Analytics"}
                </h2>
                <small>Based on recorded expenses</small>
              </div>
              <DateFilter
                query={q}
                today={Temporal.Now.plainDateISO(wedding.timezone).toString()}
              />
            </div>
            <Suspense key={source} fallback={<SummaryLoading />}>
              <Analytics wedding={wedding} query={q} />
            </Suspense>
          </>
        )}
      </div>
    </EventFrame>
  );
}
