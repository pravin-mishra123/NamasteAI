import { z } from "zod";
const id = z.string().regex(/^[0-9a-f]{24}$/i, "Choose a valid option.");
export const expenseSorts = {
  newest: "Newest First",
  oldest: "Oldest First",
  high: "Amount — High to Low",
  low: "Amount — Low to High",
};
export const maxExpenseChoices = 100;
const choices = (schema: z.ZodString) =>
  z
    .string()
    .max(25 * maxExpenseChoices)
    .transform((v) => v.toLowerCase().split(","))
    .pipe(z.array(schema).max(maxExpenseChoices))
    .transform((v) => [...new Set(v)].join(","))
    .optional();
export const expenseQuery = z
  .strictObject({
    q: z.string().trim().max(120).optional(),
    categoryId: choices(id),
    eventId: choices(z.string().regex(/^(?:none|[a-f0-9]{24})$/)),
    start: z.iso.date().optional(),
    end: z.iso.date().optional(),
    sort: z.enum(["newest", "oldest", "high", "low"]).optional(),
    page: z.coerce.number().int().min(1).max(1000000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
  })
  .refine((v) => !v.start || !v.end || v.start <= v.end);
export type ExpenseParams = Record<string, string | string[] | undefined>;
export type ExpenseFilter =
  { field: "categoryId" | "eventId"; id: string } | { field: "dates" };
export function removeExpenseFilter(
  query: ExpenseQuery,
  chip: ExpenseFilter,
): Partial<ExpenseQuery> {
  if (chip.field === "dates") return { start: undefined, end: undefined };
  const remaining = query[chip.field]
    ?.split(",")
    .filter((id) => id !== chip.id);
  return { [chip.field]: remaining?.join(",") || undefined };
}
export function expenseBrowse(params: ExpenseParams) {
  const { page, limit, q, categoryId, eventId, start, end, sort } = params;
  const query =
    expenseQuery.safeParse({
      page,
      limit,
      q,
      categoryId,
      eventId,
      start,
      end,
      sort,
    }).data ?? expenseQuery.parse({});
  const report = internalReport(params.report);
  const source =
    params.source === "/dashboard"
      ? "/dashboard"
      : internalReport(params.source);
  return { ...query, ...(report && { report }), ...(source && { source }) };
}
export function expensePath(
  path: string,
  query: ExpenseQuery,
  details = false,
) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (!v || (k === "limit" && v === 10) || (k === "sort" && v === "newest"))
      continue;
    params.set(k, String(v));
  }
  if (details) params.set("from", "details");
  return path + "?" + params;
}
export const receiptImageTypes = ["image/jpeg", "image/png", "image/webp"];
export const receiptTypes = [...receiptImageTypes, "application/pdf"];
// Keep each binary request below Vercel's default 4.5 MB body limit.
export const receiptChunkSize = 4 * 1024 * 1024;
export const receiptLimit = 10 * 1024 * 1024;
export const expenseCreate = z.strictObject({
  title: z
    .string()
    .trim()
    .min(1, "Enter an expense title.")
    .max(160, "Use up to 160 characters."),
  amountPaise: z.number().int().positive(),
  categoryId: id,
  expenseDate: z.iso.date("Select a valid expense date."),
  paidBy: z
    .string()
    .trim()
    .min(1, "Enter the payer’s name.")
    .max(160, "Use up to 160 characters."),
  eventId: id.optional(),
  receiptMediaId: id.toLowerCase().optional(),
  notes: z.string().trim().max(2000, "Use up to 2,000 characters.").optional(),
});
export type ExpenseInput = z.output<typeof expenseCreate>;
export type ExpenseQuery = z.output<typeof expenseQuery> & {
  report?: string;
  source?: string;
};
export function parseAmount(value: string): number | string {
  const amount = value.trim();
  if (!amount) return "Enter an amount.";
  if (/^-\d/.test(amount)) return "Amount must be greater than ₹0.";
  if (amount.length > 40) return "Enter a smaller amount.";
  if (!/^(?:\d+|\d{1,2}(?:,\d\d)*,\d{3})(?:\.\d*)?$/.test(amount))
    return "Enter a valid amount.";
  const [whole, fraction = ""] = amount.replaceAll(",", "").split(".");
  if (fraction.length > 2)
    return "Enter an amount with up to 2 decimal places.";
  const paise = Number(whole + fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(paise)) return "Enter a smaller amount.";
  return paise || "Amount must be greater than ₹0.";
}
const indian = new Intl.NumberFormat("en-IN");
export function rupees(paise: number | string) {
  const digits = String(paise).padStart(3, "0");
  const fraction = digits.slice(-2);
  return (
    "₹" +
    indian.format(BigInt(digits.slice(0, -2))) +
    (fraction === "00" ? "" : "." + fraction)
  );
}
export const expensePatch = expenseCreate
  .partial()
  .extend({
    eventId: id.nullish(),
    receiptMediaId: expenseCreate.shape.receiptMediaId.nullable(),
    notes: expenseCreate.shape.notes.nullish(),
  })
  .refine((value) => Object.keys(value).length > 0);
export type ExpensePatch = z.output<typeof expensePatch>;
export function expenseTag(id: string, revision: number) {
  return '"expense-' + id + "-" + revision + '"';
}
export function recordTime(timestamp: string, timeZone: string) {
  return new Date(timestamp).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  });
}
export const summaryQuery = z
  .strictObject({
    start: z.iso.date().optional(),
    end: z.iso.date().optional(),
    categoryId: id.toLowerCase().optional(),
    eventId: z.union([id.toLowerCase(), z.literal("none")]).optional(),
  })
  .refine((v) => !v.start || !v.end || v.start <= v.end);
export type SummaryQuery = z.output<typeof summaryQuery>;
export type ReportQuery = SummaryQuery & {
  breakdown?: "categories" | "events";
  interval?: "daily" | "weekly" | "monthly";
};
export function reportPath(query: ReportQuery = {}) {
  const params = new URLSearchParams();
  for (const key of [
    "start",
    "end",
    "categoryId",
    "eventId",
    "interval",
    "breakdown",
  ] as const) {
    const value = query[key];
    if (value) params.set(key, value);
  }
  return "/expenses/analytics" + (params.size ? "?" + params : "");
}
export function reportQuery(params: ExpenseParams): ReportQuery | undefined {
  const { start, end, categoryId, eventId, breakdown, interval } = params;
  const filter = summaryQuery.safeParse({ start, end, categoryId, eventId });
  if (!filter.success) return;
  return {
    ...filter.data,
    breakdown:
      breakdown === "categories" || breakdown === "events"
        ? breakdown
        : undefined,
    interval:
      interval === "daily" || interval === "weekly" || interval === "monthly"
        ? interval
        : undefined,
  };
}
function internalReport(value: ExpenseParams[string]) {
  if (
    typeof value !== "string" ||
    value.split("?")[0] !== "/expenses/analytics"
  )
    return;
  const parsed = reportQuery(
    Object.fromEntries(
      new URLSearchParams(value.slice(value.indexOf("?") + 1)),
    ),
  );
  return parsed && reportPath(parsed);
}
export function historyPath(q: ReportQuery, change: SummaryQuery = {}) {
  const { start, end, categoryId, eventId } = q;
  return expensePath("/expenses", {
    page: 1,
    limit: 10,
    start,
    end,
    categoryId,
    eventId,
    ...change,
    report: reportPath(q),
  });
}
export function expenseBackLabel(back: string) {
  if (back === "/dashboard") return "Back to Overview";
  if (back.split("?")[0] === "/expenses/analytics") return "Back to Analytics";
  return "Back to Expenses";
}
