import "server-only";
import mongoose, { Types } from "mongoose";
import type { PublicUser } from "@/lib/contracts/auth";
import { categoryTag, type PlanningCategory } from "@/lib/contracts/categories";
import { Category } from "../wedding/models";
import { Task } from "../tasks/model";
import { taskCategories } from "../tasks/service";
import { lockWedding } from "../wedding/lock";
import { Expense } from "../expenses/model";
import { ensureExpenseDefaults } from "../expenses/service";
type Kind = PlanningCategory["kind"];
export async function categoryKind(weddingId: string, id: string) {
  const row = await Category.findOne({
    weddingId,
    _id: id,
    kind: { $in: ["TASK", "EXPENSE"] },
  })
    .select("kind")
    .lean();
  return row?.kind === "TASK" || row?.kind === "EXPENSE" ? row.kind : undefined;
}
async function seed(weddingId: string, kind: Kind) {
  if (kind === "TASK") await taskCategories(weddingId);
  else await ensureExpenseDefaults(weddingId);
}
export async function categories(
  weddingId: string,
  id?: string,
  kind: Kind = "TASK",
  includeArchived = false,
) {
  if (!id) await seed(weddingId, kind);
  const model = kind === "TASK" ? Task : Expense;
  const [rows, counts] = await Promise.all([
    Category.find({
      weddingId,
      kind,
      ...(id ? { _id: id } : includeArchived ? {} : { archived: false }),
    })
      .sort({ name: 1 })
      .lean(),
    model.aggregate<{ _id: Types.ObjectId; count: number }>([
      {
        $match: {
          weddingId: new Types.ObjectId(weddingId),
          deletedAt: null,
          categoryId: { $type: "objectId" },
        },
      },
      { $group: { _id: "$categoryId", count: { $sum: 1 } } },
    ]),
  ]);
  const totals = new Map(counts.map((c) => [String(c._id), c.count]));
  return rows.map((c) => dto(kind, c, totals.get(String(c._id)) ?? 0));
}
function dto(
  kind: Kind,
  c: {
    _id: Types.ObjectId;
    name: string;
    isDefault: boolean;
    archived: boolean;
    __v?: number;
  },
  count: number,
): PlanningCategory {
  return {
    id: String(c._id),
    kind,
    name: c.name,
    isDefault: c.isDefault,
    archived: c.archived,
    revision: c.__v ?? 0,
    count,
  };
}
export async function writeCategory(
  user: PublicUser,
  weddingId: string,
  id: string | undefined,
  name: string | undefined,
  tag: string | null,
  kind: Kind,
) {
  const expense = kind === "EXPENSE";
  if (user.weddingId !== weddingId || (expense && user.role !== "ADMIN"))
    return "denied" as const;
  if (!id) await seed(weddingId, kind);
  return mongoose.connection.transaction(async (session) => {
    if (
      !(await lockWedding(
        user,
        weddingId,
        session,
        expense ? "expenseSequence" : "taskSequence",
        expense,
      ))
    )
      return "denied" as const;
    const fields = name ? { name, normalizedName: name.toLowerCase() } : null;
    if (!id && fields) {
      const row = await new Category({
        weddingId,
        kind,
        ...fields,
      }).save({ session });
      return dto(kind, row, 0);
    }
    if (!id) return "missing" as const;
    const scope = { weddingId, kind, _id: id };
    const existing = await Category.findOne(scope).session(session).lean();
    if (!existing || existing.archived) return "missing" as const;
    if (existing.isDefault) return "protected" as const;
    if (tag !== categoryTag(dto(kind, existing, 0))) return "stale" as const;
    const row = await Category.findOneAndUpdate(
      { ...scope, archived: false, isDefault: false },
      { $set: fields ?? { archived: true }, $inc: { __v: 1 } },
      { returnDocument: "after", session },
    ).lean();
    if (!row) return "stale" as const;
    const links = { weddingId, categoryId: id, deletedAt: null };
    const count = await (
      expense ? Expense.countDocuments(links) : Task.countDocuments(links)
    ).session(session);
    return dto(kind, row, count);
  });
}
