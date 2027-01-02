import { ReceiptCard } from "./receipt-viewer";
import { amountInWords } from "./words";
import { Suspense } from "react";
import {
  ArrowLeft,
  CalendarDays,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import {
  expenseBackLabel,
  expenseBrowse,
  expensePath,
  type ExpenseQuery,
  type ExpenseParams,
  recordTime,
  rupees,
} from "@/lib/contracts/expenses";
import {
  findExpense,
  expenseCategories,
} from "@/server/modules/expenses/service";
import { EventFrame, eventWorkspace } from "../events/frame";
import { ExpenseActions } from "./actions";
import { AddExpense } from "./add-expense";
import { ExpenseNotice } from "./notice";
import ui from "../events/events.module.css";
import s from "./expenses.module.css";
export type RecordProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<ExpenseParams>;
};
export async function ExpenseRecordPage({
  params,
  searchParams,
  edit = false,
}: RecordProps & { edit?: boolean }) {
  const { user, wedding } = await eventWorkspace();
  const { id } = await params;
  const query = await searchParams;
  const context = expenseBrowse(query);
  return (
    <EventFrame expenses user={user} wedding={wedding}>
      <Suspense
        fallback={
          <div
            role="status"
            className="h-64 animate-pulse rounded-xl border bg-white p-6"
          >
            Loading expense…
          </div>
        }
      >
        <RecordContent
          id={id}
          context={context}
          current={user.id}
          weddingId={wedding.id}
          admin={user.role === "ADMIN"}
          timezone={wedding.timezone}
          edit={edit}
          fromDetails={query.from === "details"}
        />
      </Suspense>
    </EventFrame>
  );
}
async function RecordContent({
  id,
  context,
  current,
  weddingId,
  admin,
  timezone,
  edit,
  fromDetails,
}: {
  id: string;
  context: ExpenseQuery;
  current: string;
  weddingId: string;
  admin: boolean;
  timezone: string;
  edit: boolean;
  fromDetails: boolean;
}) {
  const list = context.source ?? expensePath("/expenses", context);
  const view = expensePath("/expenses/" + encodeURIComponent(id), context);
  const back = (
    <a
      href={list}
      className="mb-3 inline-flex min-h-11 items-center gap-2 font-medium text-primary"
    >
      <ArrowLeft size={17} />
      {expenseBackLabel(list)}
    </a>
  );
  if (edit && !admin)
    return (
      <section className={ui.empty}>
        <ShieldCheck className="mb-3 text-primary" />
        <h1>Admin access required</h1>
        <p className="my-4">
          Only wedding Admins can edit or delete expenses. You can still view
          expense details and add new expenses. Unsaved changes have not been
          applied.
        </p>
        {back}
        <a href={view} className={ui.primary}>
          View Expense Details
        </a>
      </section>
    );
  const row = await findExpense(weddingId, id).catch(() => undefined);
  const categories =
    edit && row ? await expenseCategories(weddingId).catch(() => null) : [];
  if (!row || !categories)
    return (
      <section className={ui.empty} role="alert">
        <h1>
          {row === null
            ? "Expense no longer available"
            : "Couldn’t load expense"}
        </h1>
        {back}
        {row !== null && (
          <a
            className={ui.primary}
            href={
              edit
                ? expensePath(
                    "/expenses/" + encodeURIComponent(id) + "/edit",
                    context,
                    fromDetails,
                  )
                : view
            }
          >
            Try Again
          </a>
        )}
      </section>
    );
  const name =
    (row.createdBy ?? "Organizer") +
    (current === row.creatorId ? " (You)" : "");
  if (edit)
    return (
      <AddExpense
        key={current + weddingId + row.id}
        current={current}
        weddingId={weddingId}
        admin={admin}
        name={name}
        timezone={timezone}
        today={row.expenseDate}
        categories={categories}
        back={fromDetails ? view : list}
        expense={row}
      />
    );
  const date = new Date(row.expenseDate).toLocaleDateString("en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  return (
    <div className="mx-auto max-w-5xl space-y-5 wrap-anywhere">
      <ExpenseNotice weddingId={weddingId} />
      {back}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1>Expense Details</h1>
        <ExpenseActions
          key={current + String(admin)}
          details
          row={row}
          current={current}
          admin={admin}
          weddingId={weddingId}
          context={context}
        />
      </header>
      <section className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border bg-white p-6 shadow-sm">
        <div className="flex min-w-0 items-start gap-4">
          <ReceiptText className="hidden size-12 shrink-0 rounded-xl bg-secondary p-3 text-primary sm:block" />
          <div>
            <h2>{row.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className={s.badge} data-category={row.category}>
                {row.category}
                {row.archived ? " (archived)" : ""}
              </span>
              <CalendarDays size={15} />
              {date}
            </div>
          </div>
        </div>
        <div>
          Total Amount
          <strong className="block text-3xl text-primary">
            {rupees(row.amountPaise)}
          </strong>
          <span className={s.words}>{amountInWords(row.amountPaise)}</span>
        </div>
      </section>
      <section className={s.info}>
        <h2>Expense Information</h2>
        <dl>
          <div>
            <dt>Expense Title</dt>
            <dd>{row.title}</dd>
          </div>
          <div>
            <dt>Amount</dt>
            <dd>{rupees(row.amountPaise)}</dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>{row.category}</dd>
          </div>
          <div>
            <dt>Expense Date</dt>
            <dd>{date}</dd>
          </div>
          <div>
            <dt>Paid By</dt>
            <dd>{row.paidBy}</dd>
          </div>
          <div>
            <dt>Linked Event</dt>
            <dd>
              {row.event ? (
                <a
                  className="text-primary underline"
                  href={"/events/" + row.eventId}
                >
                  {row.event}
                  {row.cancelled ? " (cancelled)" : ""} ·{" "}
                  {new Date(row.eventDate!).toLocaleDateString("en-GB", {
                    dateStyle: "medium",
                    timeZone: timezone,
                  })}{" "}
                  →
                </a>
              ) : row.eventId ? (
                "Unavailable"
              ) : (
                "No linked event"
              )}
            </dd>
          </div>
          <div className="col-span-full border-t pt-4">
            <dt>Notes</dt>
            <dd className="whitespace-pre-wrap">
              {row.notes || "No notes added"}
            </dd>
          </div>
        </dl>
      </section>
      <section className={s.info}>
        <h2>Receipt</h2>
        <div className="mt-4">
          {row.receiptMediaId ? (
            <ReceiptCard id={row.receiptMediaId} title={row.title} />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              No receipt attached
              {admin && (
                <a
                  className="font-semibold text-primary"
                  href={
                    expensePath(
                      "/expenses/" + row.id + "/edit",
                      context,
                      true,
                    ) + "#receipt"
                  }
                >
                  Attach Receipt
                </a>
              )}
            </div>
          )}
        </div>
      </section>
      <section className={s.info}>
        <h2>Record Information</h2>
        <dl className={s.metadata}>
          <div>
            <dt>Added By</dt>
            <dd>{name}</dd>
          </div>
          <div>
            <dt>Created On</dt>
            <dd>{recordTime(row.createdAt, timezone)}</dd>
          </div>
          <div>
            <dt>Last Updated</dt>
            <dd>{recordTime(row.updatedAt, timezone)}</dd>
          </div>
        </dl>
      </section>
      {!admin && (
        <p className="rounded-xl bg-secondary p-4 text-primary">
          Only Admins can edit or delete expenses. Contact a wedding Admin if
          any details need to be corrected.
        </p>
      )}
    </div>
  );
}
