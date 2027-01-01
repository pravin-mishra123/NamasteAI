import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { EventFrame, eventWorkspace } from "@/features/events/frame";
import ui from "@/features/events/events.module.css";
import { ExpenseList, ExpenseLoading } from "@/features/expenses/list";
import { ExpenseNotice } from "@/features/expenses/notice";
import { expenseQuery } from "@/lib/contracts/expenses";
import { listExpenses } from "@/server/modules/expenses/service";
export const metadata = {
  title: "Expense Management",
  robots: { index: false, follow: false },
};
async function History({
  weddingId,
  current,
  admin,
  page,
}: {
  weddingId: string;
  current: string;
  admin: boolean;
  page: number;
}) {
  const result = await listExpenses(weddingId, { page, limit: 10 }).catch(
    () => null,
  );
  if (result && page > Math.max(1, result.pagination.totalPages))
    redirect("/expenses?page=" + Math.max(1, result.pagination.totalPages));
  return (
    <ExpenseList
      current={current}
      admin={admin}
      weddingId={weddingId}
      result={result}
      page={page}
    />
  );
}
export default async function Expenses({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, wedding } = await eventWorkspace();
  const query = expenseQuery.safeParse({ page: (await searchParams).page });
  if (!query.success) redirect("/expenses");
  const { page } = query.data;
  return (
    <EventFrame expenses user={user} wedding={wedding}>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>Expense Management</h1>
          <p className="mt-1 text-muted-foreground">
            Track your wedding expenses and keep every payment organized.
          </p>
        </div>
        <a href={"/expenses/new?page=" + page} className={ui.primary}>
          <Plus size={18} />
          Add Expense
        </a>
      </header>
      <ExpenseNotice weddingId={wedding.id} />
      <Suspense key={page} fallback={<ExpenseLoading />}>
        <History
          current={user.id}
          admin={user.role === "ADMIN"}
          weddingId={wedding.id}
          page={page}
        />
      </Suspense>
    </EventFrame>
  );
}
