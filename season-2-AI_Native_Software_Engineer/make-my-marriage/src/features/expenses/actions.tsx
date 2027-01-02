"use client";
import { amountInWords } from "./words";
import s from "./expenses.module.css";
import { useState } from "react";
import { DropdownMenu } from "radix-ui";
import { useReceiptActions } from "./receipt-viewer";
import {
  Download,
  Paperclip,
  Eye,
  Pencil,
  Trash2,
  MoreVertical,
} from "lucide-react";
import {
  expensePath,
  type ExpenseQuery,
  expenseTag,
  rupees,
} from "@/lib/contracts/expenses";
import type { listExpenses } from "@/server/modules/expenses/service";
import { redirectAfterSessionEnd } from "../auth/session-sync";
import { Modal } from "../events/modal";
import d from "../events/manage.module.css";
import ui from "../events/events.module.css";
import { finishExpense } from "./notice";
type Row = Awaited<ReturnType<typeof listExpenses>>["data"][number];
export function ExpenseActions({
  row,
  context,
  admin,
  current,
  weddingId,
  details = false,
}: {
  row: Row;
  context: ExpenseQuery;
  admin: boolean;
  current: string;
  weddingId: string;
  details?: boolean;
}) {
  const [target, select] = useState<Row>();
  const [sheet, show] = useState(false);
  const [busy, saving] = useState(false);
  const [error, warn] = useState<"review" | "missing" | "denied" | "retry">();
  const message = {
    review:
      "Another organizer updated this expense. Review the latest details before deleting it.",
    missing: "This expense is no longer available.",
    denied: "Only Admins can delete expenses. Your access has changed.",
    retry: "Couldn’t confirm deletion. Check your connection and try again.",
  };
  const url = "/expenses/" + row.id;
  const view = expensePath(url, context);
  const edit = expensePath(url + "/edit", context, details);
  const list = context.source ?? expensePath("/expenses", context);
  const receipt = useReceiptActions(row.receiptMediaId ?? "", row.title);
  if (details && !admin) return null;
  const attach = edit + "#receipt";
  function confirm() {
    show(false);
    select(row);
    warn(undefined);
  }
  async function remove() {
    if (!target || busy) return;
    saving(true);
    warn(undefined);
    try {
      const response = await fetch("/api/v1/expenses/" + target.id, {
        method: "DELETE",
        headers: {
          "If-Match": expenseTag(target.id, target.revision),
          "X-Expected-Account-Id": current,
          "X-Expected-Wedding-Id": weddingId,
        },
        signal: AbortSignal.timeout(20000),
      });
      if (response.status === 204)
        return finishExpense(weddingId, "deleted", list);
      if (response.status === 401)
        return redirectAfterSessionEnd("/access-check");
      if (response.status === 412) {
        if ((await response.json()).error.code !== "EXPENSE_CHANGED")
          return redirectAfterSessionEnd("/access-check");
        return warn("review");
      }
      if (response.status === 404) return warn("missing");
      if (response.status === 403) return warn("denied");
      throw Error();
    } catch {
      warn("retry");
    } finally {
      saving(false);
    }
  }
  const trigger = (
    <button
      className="inline-grid size-11 place-items-center rounded-lg hover:bg-muted"
      aria-label={"Actions for " + row.title}
    >
      <MoreVertical size={19} />
    </button>
  );
  const item =
    "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 font-medium hover:bg-muted focus:bg-muted";
  const review = error === "review";
  const blocked = error === "denied" || error === "missing";
  return (
    <>
      {receipt.overlay}
      {details ? (
        <div className="flex flex-wrap gap-2">
          <a href={edit} className={ui.primary}>
            <Pencil size={16} />
            Edit Expense
          </a>
          <button className={item + " border text-red-700"} onClick={confirm}>
            <Trash2 size={16} />
            Delete Expense
          </button>
        </div>
      ) : (
        <>
          <div className="hidden sm:block">
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  collisionPadding={12}
                  className="z-40 min-w-48 rounded-xl border bg-white p-2 text-sm shadow-lg"
                >
                  <DropdownMenu.Item asChild>
                    <a className={item} href={view}>
                      <Eye size={17} />
                      View Details
                    </a>
                  </DropdownMenu.Item>
                  {row.receiptMediaId ? (
                    <>
                      <DropdownMenu.Item
                        className={item}
                        onSelect={receipt.preview}
                      >
                        <Paperclip size={17} />
                        View Receipt
                      </DropdownMenu.Item>
                      <DropdownMenu.Item
                        className={item}
                        disabled={receipt.busy}
                        onSelect={() => void receipt.download()}
                      >
                        <Download size={17} />
                        Download Receipt
                      </DropdownMenu.Item>
                    </>
                  ) : (
                    admin && (
                      <DropdownMenu.Item asChild>
                        <a className={item} href={attach}>
                          <Paperclip size={17} />
                          Attach Receipt
                        </a>
                      </DropdownMenu.Item>
                    )
                  )}
                  {admin && (
                    <>
                      <DropdownMenu.Item asChild>
                        <a className={item} href={edit}>
                          <Pencil size={17} />
                          Edit Expense
                        </a>
                      </DropdownMenu.Item>
                      <DropdownMenu.Item
                        className={item + " text-red-700"}
                        onSelect={confirm}
                      >
                        <Trash2 size={17} />
                        Delete Expense
                      </DropdownMenu.Item>
                    </>
                  )}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
          <div className="sm:hidden" onClick={() => show(true)}>
            {trigger}
          </div>
        </>
      )}
      {sheet && (
        <Modal title="Expense actions" close={() => show(false)}>
          <p className="my-3 wrap-anywhere">
            {row.title} · {rupees(row.amountPaise)}
            <span className={s.words}>{amountInWords(row.amountPaise)}</span>
          </p>
          <a className={item} href={view}>
            <Eye size={17} />
            View Details
          </a>
          {row.receiptMediaId ? (
            <>
              <button
                className={item}
                onClick={() => {
                  show(false);
                  receipt.preview();
                }}
              >
                <Paperclip size={17} />
                View Receipt
              </button>
              <button
                className={item}
                disabled={receipt.busy}
                onClick={() => {
                  show(false);
                  void receipt.download();
                }}
              >
                <Download size={17} />
                Download Receipt
              </button>
            </>
          ) : (
            admin && (
              <a className={item} href={attach}>
                <Paperclip size={17} />
                Attach Receipt
              </a>
            )
          )}
          {admin && (
            <>
              <a className={item} href={edit}>
                <Pencil size={17} />
                Edit Expense
              </a>
              <button
                className={item + " w-full text-red-700"}
                onClick={confirm}
              >
                <Trash2 size={17} />
                Delete Expense
              </button>
            </>
          )}
        </Modal>
      )}
      {target && (
        <Modal
          title={
            review
              ? "Expense details have changed"
              : blocked
                ? "Unable to delete expense"
                : "Delete expense?"
          }
          busy={busy}
          close={() => select(undefined)}
          icon={<Trash2 />}
        >
          <div className="my-4 rounded-xl bg-muted p-4 text-left wrap-anywhere">
            <strong>{target.title}</strong>
            <p className="my-1 text-lg font-semibold">
              {rupees(target.amountPaise)}
              <span className={s.words}>
                {amountInWords(target.amountPaise)}
              </span>
            </p>
            {target.category} ·{" "}
            {new Date(target.expenseDate).toLocaleDateString("en-GB", {
              dateStyle: "medium",
              timeZone: "UTC",
            })}{" "}
            · Paid by {target.paidBy}
          </div>
          {!review && !blocked && (
            <p>
              This expense will be removed from your expense history and total
              expenditure. This action cannot be undone.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-3 text-red-800">
              {message[error]}
            </p>
          )}
          <div className={d.buttons}>
            <button disabled={busy} data-safe onClick={() => select(undefined)}>
              Cancel
            </button>
            {review || blocked ? (
              <button
                className={d.confirm}
                onClick={() => window.location.assign(review ? view : list)}
              >
                {review ? "Review Expense" : "Back to Expenses"}
              </button>
            ) : (
              <button disabled={busy} className={d.danger} onClick={remove}>
                {busy ? "Deleting…" : error ? "Try Again" : "Delete Expense"}
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
