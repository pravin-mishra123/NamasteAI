import "server-only";
import mongoose, { Types } from "mongoose";
import type { PublicUser } from "@/lib/contracts/auth";
import { categoryTag, type TaskCategory } from "@/lib/contracts/tasks";
import { Category } from "../wedding/models";
import { Task } from "./model";
import { taskCategories } from "./service";
import { lockWedding } from "../wedding/lock";
export async function categories(weddingId: string, id?: string) {
  if (!id) await taskCategories(weddingId);
  const [rows, counts] = await Promise.all([
    Category.find({
      weddingId,
      kind: "TASK",
      ...(id ? { _id: id } : { archived: false }),
    })
      .sort({ name: 1 })
      .lean(),
    Task.aggregate<{ _id: Types.ObjectId; count: number }>([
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
  return rows.map((c) => dto(c, totals.get(String(c._id)) ?? 0));
}
function dto(
  c: {
    _id: Types.ObjectId;
    name: string;
    isDefault: boolean;
    archived: boolean;
    __v?: number;
  },
  count: number,
): TaskCategory {
  return {
    id: String(c._id),
    kind: "TASK",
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
) {
  if (!id) await taskCategories(weddingId);
  return mongoose.connection.transaction(async (session) => {
    if (!(await lockWedding(user, weddingId, session)))
      return "denied" as const;
    const fields = name ? { name, normalizedName: name.toLowerCase() } : null;
    if (!id && fields) {
      const row = await new Category({
        weddingId,
        kind: "TASK",
        ...fields,
      }).save({ session });
      return dto(row, 0);
    }
    if (!id) return "missing" as const;
    const scope = { weddingId, kind: "TASK" as const, _id: id };
    const existing = await Category.findOne(scope).session(session).lean();
    if (!existing || existing.archived) return "missing" as const;
    if (existing.isDefault) return "protected" as const;
    if (tag !== categoryTag(dto(existing, 0))) return "stale" as const;
    const row = await Category.findOneAndUpdate(
      { ...scope, archived: false, isDefault: false },
      { $set: fields ?? { archived: true }, $inc: { __v: 1 } },
      { returnDocument: "after", session },
    ).lean();
    if (!row) return "stale" as const;
    const count = await Task.countDocuments({
      weddingId,
      categoryId: id,
      deletedAt: null,
    }).session(session);
    return dto(row, count);
  });
}
