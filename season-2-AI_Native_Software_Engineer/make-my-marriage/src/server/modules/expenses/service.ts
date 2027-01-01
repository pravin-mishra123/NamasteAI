import "server-only";
import mongoose, { Types } from "mongoose";
import { createHash } from "node:crypto";
import type { PublicUser } from "@/lib/contracts/auth";
import type { ExpenseInput, ExpenseQuery } from "@/lib/contracts/expenses";
import { Category } from "../wedding/models";
import { defaults } from "../wedding/workspace";
import { lockWedding } from "../wedding/lock";
import { WeddingEvent } from "../events/model";
import { Expense, type ExpenseRecord } from "./model";

type Row = ExpenseRecord & { _id: Types.ObjectId };
function dto(row: Row) {
  return {
    id: String(row._id),
    title: row.title,
    amountPaise: row.amountPaise,
    categoryId: String(row.categoryId),
    expenseDate: row.expenseDate,
    paidBy: row.paidBy,
    eventId: row.eventId?.toString(),
    notes: row.notes,
    createdBy: row.createdBy?.displayName,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
export async function expenseCategories(weddingId: string) {
  const scope = { weddingId, kind: "EXPENSE" } as const;
  const existing = await Category.distinct("normalizedName", scope);
  const missing = defaults.EXPENSE.filter(
    (name) => !existing.includes(name.toLowerCase()),
  );
  if (missing.length)
    await Category.bulkWrite(
      missing.map((name) => ({
        updateOne: {
          filter: { ...scope, normalizedName: name.toLowerCase() },
          update: { $setOnInsert: { name, isDefault: true, archived: false } },
          upsert: true,
        },
      })),
    );
  const rows = await Category.find({ ...scope, archived: false })
    .select("name")
    .sort({ _id: 1 })
    .lean();
  return rows.map((row) => ({ id: String(row._id), name: row.name }));
}
export async function createExpense(
  user: PublicUser,
  weddingId: string,
  input: ExpenseInput,
  key: string,
) {
  if (!user.role || user.weddingId !== weddingId) return "denied";
  const requestHash = createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex");
  await Expense.init();
  return mongoose.connection.transaction(async (session) => {
    if (!(await lockWedding(user, weddingId, session, "expenseSequence")))
      return "denied" as const;
    const previous = await Expense.findOne({
      weddingId,
      "createdBy.userId": user.id,
      idempotencyKey: key,
    })
      .session(session)
      .lean();
    if (previous)
      return previous.requestHash === requestHash
        ? dto(previous)
        : ("conflict" as const);
    if (
      !(await Category.exists({
        _id: input.categoryId,
        weddingId,
        kind: "EXPENSE",
        archived: false,
      }).session(session))
    )
      return "categoryId" as const;
    if (
      input.eventId &&
      !(await WeddingEvent.exists({
        _id: input.eventId,
        weddingId,
        status: { $ne: "CANCELLED" },
      }).session(session))
    )
      return "eventId" as const;
    const record = await new Expense({
      ...input,
      weddingId,
      createdBy: { userId: user.id, displayName: user.name },
      requestHash,
      idempotencyKey: key,
    }).save({ session });
    return dto(record.toObject());
  });
}
export async function listExpenses(
  weddingId: string,
  { page, limit }: ExpenseQuery,
) {
  const [result] = await Expense.aggregate<{
    rows: Row[];
    summary: { total: number; paise: string }[];
  }>([
    { $match: { weddingId: new Types.ObjectId(weddingId) } },
    { $sort: { expenseDate: -1, _id: -1 } },
    {
      $facet: {
        rows: [{ $skip: (page - 1) * limit }, { $limit: limit }],
        summary: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              paise: { $sum: { $toDecimal: { $toLong: "$amountPaise" } } },
            },
          },
          { $project: { total: 1, paise: { $toString: "$paise" } } },
        ],
      },
    },
  ]);
  const { total, paise } = result.summary[0] ?? { total: 0, paise: "0" };
  const [categories, events] = await Promise.all([
    Category.find({
      weddingId,
      kind: "EXPENSE",
      _id: { $in: result.rows.map((r) => r.categoryId) },
    })
      .select("name")
      .lean(),
    WeddingEvent.find({
      weddingId,
      _id: { $in: result.rows.flatMap((r) => (r.eventId ? [r.eventId] : [])) },
    })
      .select("name")
      .lean(),
  ]);
  const names = new Map(categories.map((c) => [String(c._id), c.name]));
  const titles = new Map(events.map((e) => [String(e._id), e.name]));
  return {
    data: result.rows.map((row) => ({
      ...dto(row),
      category: names.get(String(row.categoryId)) ?? "Unavailable",
      event: row.eventId
        ? (titles.get(String(row.eventId)) ?? "Unavailable")
        : undefined,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      totalPaise: paise,
    },
  };
}
