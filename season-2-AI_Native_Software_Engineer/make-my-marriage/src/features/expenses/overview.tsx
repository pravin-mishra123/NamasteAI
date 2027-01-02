import Link from "next/link";
import { Wallet, Plus } from "lucide-react";
import { expenseSummary } from "@/server/modules/expenses/summary";
import { expensePath, reportPath, rupees } from "@/lib/contracts/expenses";
import { amountInWords } from "./words";
import { dateText } from "./periods";
import { Bars } from "./charts";
import { SummaryError } from "./summary-error";
import ui from "../events/events.module.css";
import s from "./analytics.module.css";
export async function ExpenseOverview({
  wedding,
}: {
  wedding: { id: string; timezone: string };
}) {
  const data = await expenseSummary(wedding, {}, true).catch(() => null);
  const context = { source: "/dashboard", page: 1, limit: 10 };
  const add = expensePath("/expenses/new", context);
  return (
    <section id="expenses" className={s.report + " scroll-mt-20"}>
      <div className={s.row}>
        <h2>Expense Overview</h2>
        <div className={s.row}>
          <a href={reportPath()}>View Analytics</a>
          <a className={ui.primary} href={add}>
            <Plus size={16} /> Add Expense
          </a>
        </div>
      </div>
      {!data ? (
        <SummaryError title="expense overview" />
      ) : !data.count ? (
        <div className={s.empty}>
          <Wallet size={36} />
          <h3>No expenses recorded yet</h3>
          <p>
            Add your first expense to see wedding totals and recent payments.
          </p>
          <a href={add}>Add Your First Expense →</a>
        </div>
      ) : (
        <>
          <div className={s.banner}>
            <Wallet />
            <div>
              Total Expenditure<strong>{rupees(data.totalPaise)}</strong>
              <small>{amountInWords(data.totalPaise)}</small>
            </div>
            <b>
              {data.count} recorded {data.count === 1 ? "expense" : "expenses"}
            </b>
          </div>
          <div className={s.pair}>
            <section className={s.card}>
              <h3>Top Spending Categories</h3>
              <Bars
                rows={data.categories}
                total={data.totalPaise}
                query={{}}
                kind="categories"
              />
              <a href={reportPath({ breakdown: "categories" })}>
                View Full Breakdown →
              </a>
            </section>
            <section className={s.card}>
              <h3>Recent Expenses</h3>
              <div className={s.recent}>
                {data.recent.map((r) => (
                  <a
                    key={r.id}
                    href={expensePath("/expenses/" + r.id, context)}
                  >
                    <div className={s.row}>
                      <strong>{r.title}</strong>
                      <b>{rupees(r.amountPaise)}</b>
                    </div>
                    <small>
                      {r.category} · {r.event}
                      {r.addedBy ? " · Added by " + r.addedBy : ""} ·{" "}
                      {dateText(r.expenseDate)}
                    </small>
                  </a>
                ))}
              </div>
              <Link href="/expenses">View All Expenses →</Link>
            </section>
          </div>
        </>
      )}
    </section>
  );
}
