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
  return (
    expenseQuery.safeParse({
      page,
      limit,
      q,
      categoryId,
      eventId,
      start,
      end,
      sort,
    }).data ?? expenseQuery.parse({})
  );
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
  notes: z.string().trim().max(2000, "Use up to 2,000 characters.").optional(),
});
export type ExpenseInput = z.output<typeof expenseCreate>;
export type ExpenseQuery = z.output<typeof expenseQuery>;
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
