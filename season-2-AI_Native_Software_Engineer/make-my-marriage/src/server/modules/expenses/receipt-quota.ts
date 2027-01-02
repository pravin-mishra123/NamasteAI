import "server-only";
import mongoose, { Types, type ClientSession } from "mongoose";
import { Wedding } from "../wedding/models";
import { ExpenseReceipt } from "./model";

// The caller holds a write lock on the wedding. Reconcile the receipt share
// separately so TTL deletion cannot leak capacity or erase other media usage.
export async function reconcileReceipts(
  weddingId: string,
  session: ClientSession,
  reserve = 0,
  expiresAt?: Date,
) {
  const wedding = await Wedding.findById(weddingId)
    .select("storage")
    .session(session)
    .lean();
  if (!wedding) throw new Error("Wedding unavailable");
  const storage = wedding.storage;
  const scope = new Types.ObjectId(weddingId);
  // Only legacy records need their binary payload measured. Keep the normal
  // aggregation on fields in the wedding/size/expiry index.
  await ExpenseReceipt.collection.updateMany(
    { weddingId: scope, sizeBytes: null },
    [{ $set: { sizeBytes: { $binarySize: "$bytes" } } }],
    { session },
  );
  const now = new Date();
  const [totals] = await ExpenseReceipt.aggregate<{
    used: number;
    reserved: number;
    next?: Date;
  }>([
    { $match: { weddingId: scope } },
    {
      $group: {
        _id: null,
        used: { $sum: { $cond: ["$expiresAt", 0, "$sizeBytes"] } },
        reserved: {
          $sum: { $cond: [{ $gt: ["$expiresAt", now] }, "$sizeBytes", 0] },
        },
        next: {
          $min: { $cond: [{ $gt: ["$expiresAt", now] }, "$expiresAt", null] },
        },
      },
    },
  ]).session(session);
  const used = totals?.used ?? 0,
    reserved = totals?.reserved ?? 0;
  const usedBytes =
    Math.max(0, (storage?.usedBytes ?? 0) - (storage?.receiptUsedBytes ?? 0)) +
    used;
  const reservedBytes =
    Math.max(
      0,
      (storage?.reservedBytes ?? 0) - (storage?.receiptReservedBytes ?? 0),
    ) + reserved;
  const fits =
    usedBytes + reservedBytes + reserve <= (storage?.quotaBytes ?? 20000000000);
  const extra = fits ? reserve : 0;
  let next = totals?.next;
  if (extra && expiresAt && (!next || expiresAt < next)) next = expiresAt;
  await Wedding.updateOne(
    { _id: weddingId },
    {
      $set: {
        "storage.usedBytes": usedBytes,
        "storage.reservedBytes": reservedBytes + extra,
        "storage.receiptUsedBytes": used,
        "storage.receiptReservedBytes": reserved + extra,
        "storage.nextReceiptExpiry": next ?? null,
      },
    },
    { session, timestamps: false },
  );
  return fits;
}

export async function releaseExpiredReceipts() {
  const due = await Wedding.find({
    "storage.nextReceiptExpiry": { $lte: new Date() },
  })
    .select("_id")
    .sort({ "storage.nextReceiptExpiry": 1 })
    .limit(25)
    .lean();
  for (const { _id } of due) {
    await mongoose.connection.transaction(async (session) => {
      const lock = await Wedding.updateOne(
        { _id, "storage.nextReceiptExpiry": { $lte: new Date() } },
        { $inc: { expenseSequence: 1 } },
        { session, timestamps: false },
      );
      if (lock.matchedCount) await reconcileReceipts(String(_id), session);
    });
  }
  return due.length;
}
