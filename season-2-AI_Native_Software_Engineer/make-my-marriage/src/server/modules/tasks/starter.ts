import "server-only";
import mongoose from "mongoose";
import { createHash } from "node:crypto";
import type { PublicUser } from "@/lib/contracts/auth";
import { suggestions } from "@/lib/contracts/starter";
import { Category } from "../wedding/models";
import { StarterReceipt, Task } from "./model";
import { lockWedding } from "../wedding/lock";

export async function importedIds(weddingId: string) {
  const rows = await Task.distinct("starterId", {
    weddingId,
    starterId: { $type: "string" },
  });
  return rows.filter((id): id is string => typeof id === "string");
}
export async function importStarter(
  user: PublicUser,
  weddingId: string,
  ids: string[],
  key: string,
) {
  if (user.weddingId !== weddingId || !user.role) return "denied";
  const requestHash = createHash("sha256")
    .update(JSON.stringify([...ids].sort()))
    .digest("hex");
  await Promise.all([Task.init(), StarterReceipt.init()]);
  return mongoose.connection.transaction(async (session) => {
    if (!(await lockWedding(user, weddingId, session)))
      return "denied" as const;
    const scope = { weddingId, userId: user.id, idempotencyKey: key };
    const receipt = await StarterReceipt.findOne(scope).session(session).lean();
    if (receipt) {
      if (receipt.requestHash !== requestHash) return "conflict" as const;
      return { added: receipt.added, alreadyAdded: receipt.alreadyAdded };
    }
    // Imports made before receipts were introduced recorded the batch on tasks.
    const previous = await Task.find({
      weddingId,
      starterId: { $type: "string" },
    })
      .select("starterId starterBatch createdBy.userId requestHash")
      .session(session)
      .lean();
    const replay = previous.filter(
      (t) => t.starterBatch === key && String(t.createdBy?.userId) === user.id,
    );
    if (replay.some((t) => t.requestHash !== requestHash))
      return "conflict" as const;
    const existing = new Set(previous.map((t) => t.starterId));
    const added = replay.length
      ? ids.filter((id) => replay.some((t) => t.starterId === id))
      : ids.filter((id) => !existing.has(id));
    if (!replay.length && added.length) {
      const selected = suggestions.filter((item) => added.includes(item.id));
      const categories = await Category.find({
        weddingId,
        kind: "TASK",
        archived: false,
        normalizedName: { $in: selected.map((t) => t.category.toLowerCase()) },
      })
        .select("normalizedName")
        .session(session)
        .lean();
      await Task.insertMany(
        selected.map(({ id, title, category, priority }) => ({
          weddingId,
          title,
          priority,
          starterId: id,
          categoryId: categories.find(
            (c) => c.normalizedName === category.toLowerCase(),
          )?._id,
          createdBy: { userId: user.id, displayName: user.name },
          idempotencyKey: "starter:" + id,
          requestHash,
        })),
        { session, ordered: true },
      );
    }
    const result = {
      added,
      alreadyAdded: ids.filter((id) => !added.includes(id)),
    };
    await new StarterReceipt({ ...scope, requestHash, ...result }).save({
      session,
    });
    return result;
  });
}
