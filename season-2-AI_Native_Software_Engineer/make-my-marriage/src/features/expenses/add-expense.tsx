"use client";

import { ReceiptField } from "./receipt-field";
import { amountInWords } from "./words";
import type { findExpense } from "@/server/modules/expenses/service";
import { finishExpense } from "./notice";

import { useState, useRef, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, IndianRupee, Check, LoaderCircle } from "lucide-react";
import {
  expenseBackLabel,
  expenseCreate,
  expenseTag,
  recordTime,
  parseAmount,
  rupees,
  type ExpenseInput,
} from "@/lib/contracts/expenses";
import { sessionEnded, redirectAfterSessionEnd } from "../auth/session-sync";
import { useHydrated } from "../wedding/use-hydrated";
import { EventPicker } from "../events/event-picker";
import { Modal } from "../events/modal";
import ui from "../events/events.module.css";
import d from "../events/manage.module.css";
import s from "./expenses.module.css";

type Props = {
  admin: boolean;
  expense?: NonNullable<Awaited<ReturnType<typeof findExpense>>>;
  current: string;
  name: string;
  weddingId: string;
  timezone: string;
  today: string;
  categories: { id: string; name: string }[];
  back: string;
};
export function AddExpense({
  admin,
  expense,
  current,
  name,
  weddingId,
  timezone,
  today,
  categories,
  back,
}: Props) {
  const hydrated = useHydrated();
  const router = useRouter();
  // The revision and draft must always refer to the same snapshot.
  const [original] = useState(expense);
  const [failure, setFailure] = useState<"stale" | "missing" | "denied">();
  const [hasConflict, markConflict] = useState(false);
  const stale =
    hasConflict || (!!original && original.revision !== expense?.revision);
  const [initial] = useState({
    title: original?.title ?? "",
    amount: original
      ? rupees(original.amountPaise).slice(1).replaceAll(",", "")
      : "",
    categoryId: original?.categoryId ?? "",
    expenseDate: today,
    paidBy: original?.paidBy ?? "",
    eventId: original?.eventId ?? "",
    receiptMediaId: original?.receiptMediaId ?? "",
    notes: original?.notes ?? "",
  });
  type Field = keyof typeof initial;
  const [draft, setDraft] = useState(initial);
  const preview = parseAmount(draft.amount);
  const [issues, errors] = useState<Partial<Record<Field, string>>>({});
  const [missing, setMissing] = useState(false);
  const [blocked, block] = useState(false);
  const [busy, saving] = useState(false);
  const [error, warn] = useState("");
  const [leave, ask] = useState("");
  const leaving = useRef(false);
  const [uncertain, remember] = useState<{
    input: ExpenseInput;
    key: string;
  }>();
  const [revision, confirmRevision] = useState<ExpenseInput>();
  const [conflict, setConflict] = useState(false);
  const dirty =
    blocked ||
    !!uncertain ||
    (Object.keys(initial) as Field[]).some((k) => draft[k] !== initial[k]);
  useEffect(() => {
    if (!dirty && !busy) return;
    function guard(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        !(e.target instanceof Element)
      )
        return;
      const a = e.target.closest("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.target === "_blank") return;
      e.preventDefault();
      if (!busy) ask(a.href);
    }
    function unload(e: BeforeUnloadEvent) {
      if (!leaving.current) e.preventDefault();
    }
    function ended() {
      leaving.current = true;
    }
    document.addEventListener("click", guard, true);
    window.addEventListener("beforeunload", unload);
    window.addEventListener(sessionEnded, ended);
    return () => {
      document.removeEventListener("click", guard, true);
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener(sessionEnded, ended);
    };
  }, [dirty, busy]);
  function focus(id: string) {
    requestAnimationFrame(() => {
      const node = document.getElementById(id);
      node?.focus({ preventScroll: true });
      node?.scrollIntoView({ block: "center" });
    });
  }
  function change(field: Field, value: string) {
    setDraft((prev) => ({ ...prev, [field]: value }));
    errors((prev) => ({ ...prev, [field]: undefined }));
    if (field === "eventId") setMissing(false);
    warn("");
  }
  function bind(field: Field) {
    return {
      id: field,
      name: field,
      value: draft[field],
      "aria-invalid": !!issues[field],
      "aria-describedby": issues[field] ? field + "-error" : undefined,
      onChange: (
        e: React.ChangeEvent<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >,
      ) => change(field, e.target.value),
    };
  }
  function hint(field: Field, help?: string) {
    return issues[field] ? (
      <small id={field + "-error"} role="alert">
        {issues[field]}
      </small>
    ) : help ? (
      <small>{help}</small>
    ) : null;
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (blocked || busy || conflict || failure || (original && !dirty)) return;
    if (stale) {
      setFailure("stale");
      return;
    }
    const { amount, eventId, notes, ...rest } = draft;
    const amountPaise = parseAmount(amount);
    const parsed = expenseCreate.safeParse({
      ...rest,
      receiptMediaId: draft.receiptMediaId || undefined,
      amountPaise,
      eventId: eventId || undefined,
      notes: notes.trim() || undefined,
    });
    const invalid: typeof issues = {};
    if (!parsed.success)
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0]);
        if (field !== "amountPaise") invalid[field as Field] = issue.message;
      }
    if (typeof amountPaise === "string") invalid.amount = amountPaise;
    if (
      uncertain &&
      parsed.success &&
      JSON.stringify(parsed.data) === JSON.stringify(uncertain.input)
    ) {
      return submit(uncertain.input);
    }
    if (!draft.categoryId) invalid.categoryId = "Select a category.";
    else if (
      draft.categoryId !== original?.categoryId &&
      !categories.some((c) => c.id === draft.categoryId)
    )
      invalid.categoryId =
        "This category is no longer available. Select another category.";
    if (!draft.expenseDate) invalid.expenseDate = "Select an expense date.";
    if (missing) invalid.eventId = "Event unavailable";
    errors(invalid);
    const first = (Object.keys(initial) as Field[]).find((key) => invalid[key]);
    if (first) {
      focus(first);
      return;
    }
    if (!parsed.success) return;
    if (uncertain) {
      confirmRevision(parsed.data);
      return;
    }
    await submit(parsed.data);
  }
  async function submit(input: ExpenseInput) {
    if (busy || conflict) return;
    confirmRevision(undefined);
    saving(true);
    warn("");
    // Keep one key for the payment, including a confirmed revision. A late
    // commit of the original must conflict with it rather than insert twice.
    const key = uncertain?.key ?? crypto.randomUUID();
    function unknownOutcome() {
      if (original) {
        warn(
          "Couldn’t confirm your changes. Check your connection and try again. Your draft is still here.",
        );
        focus("save-error");
        return;
      }
      remember(uncertain ?? { input, key });
      warn(
        "The payment may already be recorded. Retry the original details or check Expense History.",
      );
      focus("save-error");
    }
    try {
      const response = await fetch(
        "/api/v1/expenses" + (original ? "/" + original.id : ""),
        {
          method: original ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
            ...(original
              ? { "If-Match": expenseTag(original.id, original.revision) }
              : { "Idempotency-Key": key }),
            "X-Expected-Account-Id": current,
            "X-Expected-Wedding-Id": weddingId,
          },
          body: JSON.stringify(
            original
              ? {
                  ...input,
                  receiptMediaId: input.receiptMediaId ?? null,
                  eventId: input.eventId ?? null,
                  notes: input.notes ?? null,
                }
              : input,
          ),
          signal: AbortSignal.timeout(20000),
        },
      );
      if (original) {
        if (response.status === 404) {
          setFailure("missing");
          focus("expense-conflict");
          return;
        }
        if (response.status === 403) {
          setFailure("denied");
          focus("expense-conflict");
          router.refresh();
          return;
        }
        if (
          response.status === 412 &&
          (await response.json()).error.code === "EXPENSE_CHANGED"
        ) {
          markConflict(true);
          return setFailure("stale");
        }
      }
      if ([401, 403, 412].includes(response.status))
        return redirectAfterSessionEnd("/access-check");
      if (response.status === 409) {
        setConflict(true);
        focus("save-error");
        return;
      }
      if (response.status === 422) {
        const detail = (await response.json()).error.details[0];
        if (
          input.eventId !== (draft.eventId || undefined) ||
          input.categoryId !== draft.categoryId
        ) {
          warn(
            "The original event or category is unavailable. Review the current details before saving.",
          );
          focus("save-error");
          return;
        }
        if (detail.field === "receiptMediaId") {
          errors({ receiptMediaId: detail.message });
          focus("receiptMediaId");
          return;
        }
        if (detail.field === "eventId") setMissing(true);
        else {
          errors({ categoryId: detail.message });
          router.refresh();
        }
        focus(detail.field);
        return;
      }
      if (response.status === 429) {
        warn("Too many requests. Please wait a minute before trying again.");
        focus("save-error");
        return;
      }
      if (response.status !== (original ? 200 : 201)) return unknownOutcome();
      leaving.current = true;
      finishExpense(
        weddingId,
        !original
          ? "added"
          : original.receiptMediaId === input.receiptMediaId
            ? "updated"
            : input.receiptMediaId
              ? "receiptChanged"
              : "receiptRemoved",
        back,
      );
    } catch {
      unknownOutcome();
    } finally {
      if (!leaving.current) saving(false);
    }
  }
  function cancel() {
    if (dirty) ask(back);
    else window.location.assign(back);
  }
  return (
    <div className="mx-auto max-w-3xl">
      <a
        href={back}
        className="mb-3 inline-flex min-h-11 items-center gap-2 font-medium text-primary"
      >
        <ArrowLeft size={17} />
        {original && back.startsWith("/expenses/")
          ? "Back to Expense Details"
          : expenseBackLabel(back)}
      </a>
      <h1>{original ? "Edit Expense" : "Add Expense"}</h1>
      <p className="mt-1 mb-6 text-muted-foreground">
        {original
          ? "Update the details of this recorded wedding expense."
          : "Record an expense for your wedding."}
      </p>
      {(failure || stale) && (
        <div
          id="expense-conflict"
          tabIndex={-1}
          role="alert"
          className="my-4 rounded-xl bg-amber-50 p-4 text-amber-950"
        >
          {failure === "missing"
            ? "This expense is no longer available."
            : failure === "denied"
              ? "Only Admins can edit expenses. Your changes haven’t been saved."
              : "This expense has changed. Reloading will replace your unsaved changes with the latest expense details."}
          <a
            href={
              failure === "missing" || failure === "denied"
                ? "/expenses?" + back.split("?")[1]
                : "/expenses/" +
                  original?.id +
                  "/edit?" +
                  back.split("?")[1] +
                  (back.startsWith("/expenses/") ? "&from=details" : "")
            }
            className="block py-2 font-semibold underline"
          >
            {failure === "missing" || failure === "denied"
              ? "Back to Expenses"
              : "Reload Expense"}
          </a>
        </div>
      )}
      <form
        method="post"
        noValidate
        onSubmit={save}
        className={ui.form + " " + s.form}
      >
        <fieldset disabled={!hydrated || busy} className="min-w-0">
          <section>
            <h2>Expense Details</h2>
            <div className={ui.field}>
              <label htmlFor="title">Expense Title *</label>
              <input
                {...bind("title")}
                required
                maxLength={160}
                placeholder="Enter expense title"
              />
              {hint("title")}
            </div>
            <div className={ui.pair}>
              <div className={ui.field}>
                <label htmlFor="amount">Amount (INR) *</label>
                <span className={ui.icon}>
                  <IndianRupee />
                  <input
                    {...bind("amount")}
                    required
                    inputMode="decimal"
                    placeholder="0.00"
                  />
                </span>
                {hint(
                  "amount",
                  typeof preview === "number"
                    ? amountInWords(preview)
                    : "Enter the actual amount paid.",
                )}
              </div>
              <div className={ui.field}>
                <label htmlFor="categoryId">Category *</label>
                <select {...bind("categoryId")} required>
                  <option value="">Select category</option>
                  {original &&
                    !categories.some((c) => c.id === original.categoryId) &&
                    draft.categoryId === original.categoryId && (
                      <option value={original.categoryId}>
                        {original.category} (archived)
                      </option>
                    )}
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {hint(
                  "categoryId",
                  original &&
                    draft.categoryId === original.categoryId &&
                    !categories.some((c) => c.id === draft.categoryId)
                    ? "You can keep this archived category or choose an active replacement."
                    : undefined,
                )}
              </div>
            </div>
            <div className={ui.pair}>
              <div className={ui.field}>
                <label htmlFor="expenseDate">Expense Date *</label>
                <input {...bind("expenseDate")} required type="date" />
                {hint("expenseDate")}
              </div>
              <div className={ui.field}>
                <label htmlFor="paidBy">Paid By *</label>
                <input
                  {...bind("paidBy")}
                  required
                  maxLength={160}
                  placeholder="Enter payer’s name"
                />
                {hint("paidBy", "Who paid for this expense?")}
              </div>
            </div>
            <EventPicker
              expense
              original={
                original?.eventId
                  ? {
                      id: original.eventId,
                      name:
                        (original.event ?? "Unavailable") +
                        (original.cancelled ? " (cancelled)" : ""),
                    }
                  : undefined
              }
              timezone={timezone}
              value={draft.eventId}
              change={(value) => change("eventId", value)}
              invalid={missing}
              onMissing={setMissing}
            />
            <div className={ui.field}>
              <label htmlFor="notes">
                Notes{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </label>
              <textarea
                {...bind("notes")}
                maxLength={2000}
                rows={4}
                placeholder="Add any additional details about this expense…"
              />
              {hint("notes")}
              <small className="text-right">{draft.notes.length} / 2,000</small>
            </div>
            <ReceiptField
              original={original?.receiptMediaId}
              value={draft.receiptMediaId}
              title={draft.title}
              current={current}
              weddingId={weddingId}
              change={(id) => change("receiptMediaId", id)}
              block={block}
              disabled={busy || !hydrated}
              issue={issues.receiptMediaId}
            />
            <div className="flex items-center gap-3 border-t pt-4 wrap-anywhere">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary font-semibold text-primary">
                {name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <span>
                Added by{" "}
                <strong>
                  {name}
                  {original ? "" : " (You)"}
                </strong>
              </span>
            </div>
            {original && (
              <p className="text-sm text-muted-foreground">
                Created on {recordTime(original.createdAt, timezone)} · Last
                updated {recordTime(original.updatedAt, timezone)}
              </p>
            )}
            {!admin && (
              <p className="rounded-xl bg-secondary p-4 text-primary">
                Please review your expense details before saving. Only Admins
                can edit or delete an expense after it’s added.
              </p>
            )}
          </section>
          {(error || uncertain || conflict) && (
            <div
              tabIndex={-1}
              id="save-error"
              role="alert"
              className="mt-4 rounded-xl bg-red-50 p-4 text-red-800"
            >
              <strong>
                {conflict
                  ? "Expense already saved"
                  : uncertain
                    ? "Save not confirmed"
                    : "Couldn’t save expense"}
              </strong>
              <p>
                {conflict
                  ? "This payment was already recorded with different details. No second expense was added."
                  : error ||
                    "Your edits have not been sent. The earlier payment may already be recorded."}
              </p>
              {uncertain && !conflict && (
                <p className="mt-2 wrap-anywhere">
                  Original: {uncertain.input.title} ·{" "}
                  {rupees(uncertain.input.amountPaise)} ·{" "}
                  {uncertain.input.expenseDate}
                </p>
              )}
              {(uncertain || conflict) && (
                <a
                  className="inline-block py-2 underline"
                  href={"/expenses?page=1"}
                  target="_blank"
                  rel="noopener"
                >
                  Check Expense History in a new tab
                </a>
              )}
              {uncertain && !conflict && (
                <button
                  type="button"
                  className="block min-h-11 font-semibold underline"
                  disabled={blocked}
                  onClick={() => submit(uncertain.input)}
                >
                  Retry original expense
                </button>
              )}
            </div>
          )}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="hidden min-h-11 rounded-lg border px-6 font-semibold sm:block"
              onClick={cancel}
            >
              Cancel
            </button>
            <button
              className={ui.primary}
              type="submit"
              disabled={
                blocked ||
                conflict ||
                !!failure ||
                stale ||
                (!!original && !dirty)
              }
            >
              {busy ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <Check size={16} />
              )}
              {busy
                ? "Saving…"
                : conflict
                  ? "Already saved"
                  : error
                    ? "Try Again"
                    : original
                      ? "Save Changes"
                      : "Save Expense"}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-lg border font-semibold sm:hidden"
              onClick={cancel}
            >
              Cancel
            </button>
          </div>
        </fieldset>
      </form>
      {failure === "stale" && (
        <Modal
          title="This expense has changed"
          description="Another organizer updated this expense while you were editing it. Reloading will replace your unsaved changes with the latest expense details."
          close={() => {
            setFailure(undefined);
            focus("expense-conflict");
          }}
        >
          <div className={d.buttons}>
            <button
              data-safe
              onClick={() => {
                setFailure(undefined);
                focus("expense-conflict");
              }}
            >
              Continue Editing
            </button>
            <button
              className={d.confirm}
              onClick={() => {
                leaving.current = true;
                window.location.reload();
              }}
            >
              Reload Expense
            </button>
          </div>
        </Modal>
      )}
      {revision && (
        <Modal
          title="Save the revised expense?"
          description="Your earlier save may have succeeded. We’ll save these revised details only if no expense was recorded. An existing payment won’t be changed or duplicated."
          close={() => confirmRevision(undefined)}
        >
          <p className="mt-3 wrap-anywhere">
            {revision.title} · {rupees(revision.amountPaise)} ·{" "}
            {revision.expenseDate}
          </p>
          <div className={d.buttons}>
            <button data-safe onClick={() => confirmRevision(undefined)}>
              Continue Editing
            </button>
            <button className={d.confirm} onClick={() => submit(revision)}>
              Save Revised Expense
            </button>
          </div>
        </Modal>
      )}
      {leave && (
        <Modal
          title="Discard changes?"
          description={
            uncertain || conflict
              ? "Leaving will discard your edits and retry information. Check Expense History before adding this payment again."
              : "Your expense hasn’t been saved. Leaving this page will discard your changes."
          }
          close={() => ask("")}
        >
          <div className={d.buttons}>
            <button data-safe onClick={() => ask("")}>
              Continue Editing
            </button>
            <button
              className={d.danger}
              onClick={() => {
                leaving.current = true;
                window.location.assign(leave);
              }}
            >
              Discard Changes
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
