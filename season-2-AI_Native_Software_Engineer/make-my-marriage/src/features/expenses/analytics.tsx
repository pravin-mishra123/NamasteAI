import {
  Calculator,
  Wallet,
  ReceiptText,
  TrendingUp,
  ChartPie,
} from "lucide-react";
import { SummaryError } from "./summary-error";
import {
  expenseSummary,
  type ExpenseSummary,
} from "@/server/modules/expenses/summary";
import {
  reportPath,
  historyPath,
  expensePath,
  rupees,
  type ReportQuery,
} from "@/lib/contracts/expenses";
import { numberInWords, amountInWords } from "./words";
import { dateText } from "./periods";
import { Distribution } from "./charts";
import { Trend } from "./trend";
import ui from "../events/events.module.css";
import s from "./analytics.module.css";

function Metrics({ data: d }: { data: ExpenseSummary }) {
  const high = d.top[0];
  const cards = [
    {
      name: "Total Expenditure",
      icon: Wallet,
      value: rupees(d.totalPaise),
      words: amountInWords(d.totalPaise),
    },
    {
      name: "Total Expenses",
      icon: ReceiptText,
      value: d.count,
      words:
        numberInWords(d.count) + (d.count === 1 ? " expense" : " expenses"),
    },
    {
      name: "Average Expense",
      icon: Calculator,
      value: d.count ? rupees(d.averagePaise) : "—",
      words: d.count ? amountInWords(d.averagePaise) : "No expenses recorded",
    },
    {
      name: "Highest Expense",
      icon: TrendingUp,
      value: high ? rupees(high.amountPaise) : "—",
      words: high ? amountInWords(high.amountPaise) : "No expenses recorded",
    },
  ];
  return (
    <section className={s.metrics} aria-label="Expense summary">
      {cards.map(({ name, icon: Icon, value, words }) => (
        <div className={s.card} key={name}>
          <div className={s.row}>
            {name}
            <Icon size={19} />
          </div>
          <strong>{value}</strong>
          <small>{words}</small>
          {name === "Highest Expense" && high && (
            <p className="mt-1 line-clamp-2 text-xs" title={high.title}>
              {high.title}
            </p>
          )}
        </div>
      ))}
    </section>
  );
}
export function SummaryLoading() {
  return (
    <div
      role="status"
      aria-label="Loading expense summary"
      className={s.loading}
    >
      <div />
      <div />
      <div />
      <div />
    </div>
  );
}
export async function Analytics({
  wedding,
  query: q,
}: {
  wedding: { id: string; timezone: string };
  query: ReportQuery;
}) {
  const d = await expenseSummary(wedding, q).catch(() => null);
  const source = reportPath(q);
  if (!d)
    return (
      <SummaryError
        title={q.breakdown ? "expense breakdown" : "expense analytics"}
      />
    );
  const filtered = q.categoryId || q.eventId || q.start || q.end;
  const focused = q.categoryId || q.eventId;
  return (
    <>
      {focused && (
        <div className={s.tip}>
          <strong>
            {[
              q.categoryId && (d.categories[0]?.name ?? "Selected category"),
              q.eventId && (d.events[0]?.name ?? "Selected event"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </strong>
          <a
            href={reportPath({
              ...q,
              categoryId: undefined,
              eventId: undefined,
            })}
          >
            Clear selection
          </a>
          <a href={historyPath(q)}>View Expenses →</a>
        </div>
      )}
      <Metrics data={d} />
      {!d.count ? (
        <div className={s.empty}>
          <ChartPie size={40} />
          <h3>
            {focused
              ? "No expenses match this selection"
              : filtered
                ? "No expenses for this period"
                : "Your spending insights will appear here"}
          </h3>
          <p>
            {filtered
              ? "Try another date range or clear your selection."
              : "Record your first expense to see spending trends and breakdowns."}
          </p>
          <a
            className={ui.primary}
            href={
              filtered
                ? reportPath()
                : expensePath("/expenses/new", { source, page: 1, limit: 10 })
            }
          >
            {filtered ? "Reset to All Time" : "Add Your First Expense"}
          </a>
        </div>
      ) : q.breakdown ? (
        <Distribution kind={q.breakdown} data={d} query={q} />
      ) : (
        <>
          <div className={s.pair}>
            <Distribution kind="categories" data={d} query={q} />
            <Distribution kind="events" data={d} query={q} />
          </div>
          <div id="trend" className="scroll-mt-20">
            <Trend days={d.days} query={q} />
          </div>
          <section className={s.card}>
            <div className={s.row}>
              <h3>Top Expenses</h3>
              <a href={historyPath(q)}>View All Expenses →</a>
            </div>
            <div className={s.table}>
              <div className={s.item}>
                <span>Expense</span>
                <span>Category</span>
                <span>Event</span>
                <span>Date</span>
                <span>Amount</span>
                <span>Action</span>
              </div>
              {d.top.map((r) => (
                <div className={s.item} key={r.id}>
                  <strong>{r.title}</strong>
                  <span>{r.category}</span>
                  <span>{r.event}</span>
                  <span>{dateText(r.expenseDate)}</span>
                  <b>
                    {rupees(r.amountPaise)}
                    <small>{amountInWords(r.amountPaise)}</small>
                  </b>
                  <a
                    href={expensePath("/expenses/" + r.id, {
                      source,
                      page: 1,
                      limit: 10,
                    })}
                  >
                    View Details
                  </a>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
