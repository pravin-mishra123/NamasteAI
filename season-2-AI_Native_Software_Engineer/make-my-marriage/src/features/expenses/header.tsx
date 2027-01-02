import Link from "next/link";
import { ChartColumn, List, Plus, ArrowLeft } from "lucide-react";
import { expensePath, type ExpenseQuery } from "@/lib/contracts/expenses";
import controls from "@/components/ui/switcher.module.css";
import ui from "../events/events.module.css";
export function ExpenseHeader({
  query,
  analytics = false,
}: {
  query: ExpenseQuery;
  analytics?: boolean;
}) {
  const report =
    query.report ??
    (analytics ? query.source : undefined) ??
    "/expenses/analytics";
  return (
    <>
      {query.report && (
        <a
          className="inline-flex min-h-11 items-center gap-2 font-medium text-primary"
          href={query.report}
        >
          <ArrowLeft size={17} />
          Back to Analytics
        </a>
      )}
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>Expense Management</h1>
          <p className="mt-1 text-muted-foreground">
            Track your wedding expenses and see where your money goes.
          </p>
        </div>
        <a href={expensePath("/expenses/new", query)} className={ui.primary}>
          <Plus size={18} />
          Add Expense
        </a>
      </header>
      <nav
        className={controls.switcher + " mb-6 w-fit"}
        aria-label="Expense view"
      >
        <Link href="/expenses" aria-current={!analytics ? "page" : undefined}>
          <List size={17} />
          Expense History
        </Link>
        <a href={report} aria-current={analytics ? "page" : undefined}>
          <ChartColumn size={17} />
          Analytics
        </a>
      </nav>
    </>
  );
}
