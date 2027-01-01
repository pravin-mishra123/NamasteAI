"use client";
import { useState, useRef, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, IndianRupee, Check, LoaderCircle } from "lucide-react";
import {
  expenseCreate,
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
  current: string;
  name: string;
  weddingId: string;
  timezone: string;
  today: string;
  categories: { id: string; name: string }[];
  back: string;
};
export function AddExpense({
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
  const [initial] = useState({
    title: "",
    amount: "",
    categoryId: "",
    expenseDate: today,
    paidBy: "",
    eventId: "",
    notes: "",
  });
  type Field = keyof typeof initial;
  const [draft, setDraft] = useState(initial);
  const [issues, errors] = useState<Partial<Record<Field, string>>>({});
  const [missing, setMissing] = useState(false);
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
    if (busy || conflict) return;
    const { amount, eventId, notes, ...rest } = draft;
    const amountPaise = parseAmount(amount);
    const parsed = expenseCreate.safeParse({
      ...rest,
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
    else if (!categories.some((c) => c.id === draft.categoryId))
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
      remember(uncertain ?? { input, key });
      warn(
        "The payment may already be recorded. Retry the original details or check Expense History.",
      );
      focus("save-error");
    }
    try {
      const response = await fetch("/api/v1/expenses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": key,
          "X-Expected-Account-Id": current,
          "X-Expected-Wedding-Id": weddingId,
        },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(20000),
      });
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
      if (response.status !== 201) return unknownOutcome();
      try {
        sessionStorage.setItem("mmm:expense:" + weddingId, "1");
      } catch {
        /* Optional feedback */
      }
      leaving.current = true;
      window.location.replace("/expenses");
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
        Back to Expenses
      </a>
      <h1>Add Expense</h1>
      <p className="mt-1 mb-6 text-muted-foreground">
        Record an expense for your wedding.
      </p>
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
                {hint("amount", "Enter the actual amount paid.")}
              </div>
              <div className={ui.field}>
                <label htmlFor="categoryId">Category *</label>
                <select {...bind("categoryId")} required>
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {hint("categoryId")}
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
                Added by <strong>{name} (You)</strong>
              </span>
            </div>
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
            <button className={ui.primary} type="submit" disabled={conflict}>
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
