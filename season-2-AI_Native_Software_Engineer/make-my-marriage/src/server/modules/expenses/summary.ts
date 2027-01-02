import "server-only";
import { Types } from "mongoose";
import type { SummaryQuery } from "@/lib/contracts/expenses";
import { Expense } from "./model";
import { expenseLabels } from "./service";

type Bucket = { id: string; count: number; paise: string };
type Item = {
  id: string;
  title: string;
  categoryId: string;
  eventId: string;
  expenseDate: string;
  amountPaise: number;
  addedBy?: string;
};
type Totals = {
  categories: Bucket[];
  events: Bucket[];
  days?: Bucket[];
  top?: Item[];
  recent: Item[];
};
const project = {
  $project: {
    _id: 0,
    id: { $toString: "$_id" },
    title: 1,
    categoryId: { $toString: "$categoryId" },
    eventId: { $ifNull: [{ $toString: "$eventId" }, "none"] },
    expenseDate: 1,
    amountPaise: 1,
    addedBy: "$createdBy.displayName",
  },
};
function groups(field: string) {
  return [
    {
      $group: {
        _id: field,
        count: { $sum: 1 },
        amount: { $sum: { $toDecimal: { $toLong: "$amountPaise" } } },
      },
    },
    { $sort: { amount: -1 as const, _id: 1 as const } },
    {
      $project: {
        _id: 0,
        id: { $ifNull: [{ $toString: "$_id" }, "none"] },
        count: 1,
        paise: { $toString: "$amount" },
      },
    },
  ];
}

export async function expenseSummary(
  wedding: { id: string; timezone: string },
  query: SummaryQuery = {},
  overview = false,
) {
  const { start, end, categoryId, eventId } = query;
  const [[data], labels] = await Promise.all([
    Expense.aggregate<Totals>([
      {
        $match: {
          weddingId: new Types.ObjectId(wedding.id),
          deletedAt: null,
          ...(categoryId && { categoryId: new Types.ObjectId(categoryId) }),
          ...(eventId && {
            eventId: eventId === "none" ? null : new Types.ObjectId(eventId),
          }),
          ...((start || end) && {
            expenseDate: {
              ...(start && { $gte: start }),
              ...(end && { $lte: end }),
            },
          }),
        },
      },
      {
        $project: {
          title: 1,
          expenseDate: 1,
          amountPaise: 1,
          categoryId: 1,
          eventId: 1,
          createdAt: 1,
          "createdBy.displayName": 1,
        },
      },
      {
        $facet: {
          categories: groups("$categoryId"),
          recent: [
            { $sort: { createdAt: -1, _id: -1 } },
            { $limit: 3 },
            project,
          ],
          ...(!overview && {
            events: groups("$eventId"),
            days: groups("$expenseDate"),
            top: [
              {
                $sort: {
                  amountPaise: -1 as const,
                  expenseDate: -1 as const,
                  _id: -1 as const,
                },
              },
              { $limit: 5 },
              project,
            ],
          }),
        },
      },
    ]),
    expenseLabels(wedding.id, wedding.timezone),
  ]);
  const categories = new Map(labels.categories.map((c) => [c.id, c.name]));
  const events = new Map(labels.events.map((e) => [e.id, e]));
  const total = data.categories.reduce(
    (n, b) => n + BigInt(b.paise),
    BigInt(0),
  );
  const count = data.categories.reduce((n, b) => n + b.count, 0);
  const average = count
    ? (total + BigInt(Math.floor(count / 2))) / BigInt(count)
    : BigInt(0);
  const describe = (item: Item) => ({
    ...item,
    category: categories.get(item.categoryId) ?? "Unavailable",
    event: events.get(item.eventId)?.name ?? "Unavailable",
  });
  return {
    totalPaise: String(total),
    count,
    averagePaise: String(average),
    categories: (overview ? data.categories.slice(0, 3) : data.categories).map(
      (b) => ({ ...b, name: categories.get(b.id) ?? "Unavailable" }),
    ),
    events: (data.events ?? []).map((b) => {
      const e = events.get(b.id);
      return {
        ...b,
        name: e?.name ?? "Unavailable",
        date: e && "date" in e ? e.date : undefined,
      };
    }),
    days: data.days ?? [],
    top: (data.top ?? []).map(describe),
    recent: data.recent.map(describe),
  };
}
export type ExpenseSummary = Awaited<ReturnType<typeof expenseSummary>>;
