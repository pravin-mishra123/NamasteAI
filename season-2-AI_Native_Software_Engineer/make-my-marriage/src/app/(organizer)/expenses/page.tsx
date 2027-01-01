import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Plus } from "lucide-react";
import { EventFrame, eventWorkspace } from "@/features/events/frame";
import ui from "@/features/events/events.module.css";
import { ExpenseList, ExpenseLoading } from "@/features/expenses/list";
import { ExpenseNotice } from "@/features/expenses/notice";
import {
  expenseBrowse,
  expensePath,
  type ExpenseQuery,
} from "@/lib/contracts/expenses";
import { Temporal } from "@js-temporal/polyfill";
import {
  listExpenses,
  expenseOptions,
} from "@/server/modules/expenses/service";
export const metadata = {
  title: "Expense Management",
  robots: { index: false, follow: false },
};
async function History({
  weddingId,
  current,
  admin,
  query,
  timezone,
}: {
  weddingId: string;
  current: string;
  admin: boolean;
  query: ExpenseQuery;
  timezone: string;
}) {
  const [result, options] = await Promise.all([
    listExpenses(weddingId, query).catch(() => null),
    expenseOptions(weddingId, timezone).catch(() => null),
  ]);
  if (result && query.page > Math.max(1, result.pagination.totalPages))
    redirect(
      expensePath("/expenses", {
        ...query,
        page: Math.max(1, result.pagination.totalPages),
      }),
    );
  return (
    <ExpenseList
      current={current}
      admin={admin}
      weddingId={weddingId}
      result={result}
      query={query}
      today={Temporal.Now.plainDateISO(timezone).toString()}
      options={options}
    />
  );
}
export default async function Expenses({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, wedding } = await eventWorkspace();
  const query = expenseBrowse(await searchParams);
  return (
    <EventFrame expenses user={user} wedding={wedding}>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>Expense Management</h1>
          <p className="mt-1 text-muted-foreground">
            Track your wedding expenses and keep every payment organized.
          </p>
        </div>
        <a href={expensePath("/expenses/new", query)} className={ui.primary}>
          <Plus size={18} />
          Add Expense
        </a>
      </header>
      <ExpenseNotice weddingId={wedding.id} />
      <Suspense fallback={<ExpenseLoading />}>
        <History
          current={user.id}
          admin={user.role === "ADMIN"}
          weddingId={wedding.id}
          query={query}
          timezone={wedding.timezone}
        />
      </Suspense>
    </EventFrame>
  );
}
