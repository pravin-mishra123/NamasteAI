import { ExpenseActions } from "./actions";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Wallet,
  ReceiptText,
  TriangleAlert,
  Plus,
} from "lucide-react";
import type { listExpenses } from "@/server/modules/expenses/service";
import { rupees } from "@/lib/contracts/expenses";
import ui from "../events/events.module.css";
import s from "./expenses.module.css";
type Result = Awaited<ReturnType<typeof listExpenses>>;
const date = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
function Totals({ pagination }: { pagination?: Result["pagination"] }) {
  return (
    <section aria-label="Expense summary" className={s.totals}>
      <div>
        <Wallet aria-hidden />
        <span>Total Expenditure</span>
        <strong>{pagination ? rupees(pagination.totalPaise) : "—"}</strong>
        <p>Total amount spent across all events</p>
      </div>
      <div>
        <ReceiptText aria-hidden />
        <span>Total Expenses</span>
        <strong>{pagination?.total ?? "—"}</strong>
        <p>Expenses recorded for this wedding</p>
      </div>
    </section>
  );
}
export function ExpenseLoading() {
  return (
    <div role="status" aria-label="Loading expenses" className="animate-pulse">
      <div className={s.totals}>
        <div className="h-36" />
        <div className="h-36" />
      </div>
      <div className={s.history}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="m-6 h-10 rounded-lg bg-muted" />
        ))}
      </div>
    </div>
  );
}
export function ExpenseList({
  result,
  admin,
  current,
  weddingId,
  page,
}: {
  admin: boolean;
  current: string;
  weddingId: string;
  result: Result | null;
  page: number;
}) {
  if (!result)
    return (
      <>
        <Totals />
        <section role="alert" className={ui.empty}>
          <TriangleAlert className="mb-4 text-primary" />
          <h2>Couldn’t load expenses</h2>
          <p className="my-4">Please check your connection and try again.</p>
          <a className={ui.primary} href={"/expenses?page=" + page}>
            Try Again
          </a>
        </section>
      </>
    );
  const { data, pagination } = result;
  const { total, totalPages, limit } = pagination;
  const start = (page - 1) * limit;
  return (
    <>
      {!admin && (
        <p className="mb-5 rounded-xl bg-secondary p-4 text-primary">
          You can add and view expenses. Only Admins can edit or delete them.
        </p>
      )}
      <Totals pagination={pagination} />
      {!total ? (
        <section className={ui.empty}>
          <Image
            src="/expense-notebook.png"
            width={188}
            height={188}
            alt=""
            className="mb-5 rounded-xl"
          />
          <h2>Start tracking your wedding expenses</h2>
          <p className="mt-2 mb-6 text-muted-foreground">
            Record your first expense to keep track of your wedding spending.
          </p>
          <Link className={ui.primary} href={"/expenses/new?page=1"}>
            <Plus size={17} />
            Add Your First Expense
          </Link>
        </section>
      ) : (
        <section className={s.history}>
          <div className={s.heading}>
            <h2>Expense History</h2>
            <span>
              Showing {totalPages > 1 ? start + 1 + "–" : ""}
              {start + data.length} of {total}{" "}
              {total === 1 ? "expense" : "expenses"}
            </span>
          </div>
          <table aria-label="Expense History">
            <thead>
              <tr>
                {[
                  "Expense",
                  "Category",
                  "Linked Event",
                  "Paid By",
                  "Expense Date",
                  "Amount",
                  "Actions",
                ].map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((e) => (
                <tr key={e.id}>
                  <th scope="row">
                    <a
                      className="hover:underline"
                      href={"/expenses/" + e.id + "?page=" + page}
                    >
                      {e.title}
                    </a>
                    <small>Added by {e.createdBy}</small>
                  </th>
                  <td>
                    <span className={s.badge} data-category={e.category}>
                      {e.category}
                    </span>
                  </td>
                  <td data-label="Event">{e.event ?? "No linked event"}</td>
                  <td data-label="Paid by">{e.paidBy}</td>
                  <td>{date.format(new Date(e.expenseDate))}</td>
                  <td>{rupees(e.amountPaise)}</td>
                  <td>
                    <ExpenseActions
                      key={current + String(admin)}
                      row={e}
                      current={current}
                      weddingId={weddingId}
                      page={page}
                      admin={admin}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {totalPages > 1 && (
            <nav aria-label="Expense pages" className={s.pages}>
              <a
                aria-disabled={page === 1}
                href={page > 1 ? "/expenses?page=" + (page - 1) : undefined}
              >
                <ChevronLeft size={16} />
                Previous
              </a>
              <span>
                Page {page} of {totalPages}
              </span>
              <a
                aria-disabled={page === totalPages}
                href={
                  page < totalPages ? "/expenses?page=" + (page + 1) : undefined
                }
              >
                Next
                <ChevronRight size={16} />
              </a>
            </nav>
          )}
        </section>
      )}
    </>
  );
}
