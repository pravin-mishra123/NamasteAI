import "server-only";
import mongoose, { type ClientSession } from "mongoose";
import type { PublicUser } from "@/lib/contracts/auth";
import { lockWedding } from "../wedding/lock";
import { reconcileReceipts } from "./receipt-quota";
import sharp from "sharp";
import { receiptTypes, receiptLimit } from "@/lib/contracts/expenses";
import { validatePdf } from "./receipt-pdf";
import { ExpenseReceipt } from "./model";

function filename(encoded: string, mime: string) {
  let name = "";
  try {
    name = decodeURIComponent(encoded);
  } catch {
    /* Use a safe fallback. */
  }
  const stem = Array.from(
    name
      .split(/[\\/]/)
      .at(-1)!
      .replace(/\.[^.]*$/, "")
      .replace(/[^\p{L}\p{M}\p{N} ._()-]/gu, "_")
      .trim(),
  )
    .slice(0, 145)
    .join("");
  return (
    (stem || "receipt") +
    "." +
    (mime === "image/jpeg" ? "jpg" : mime.split("/")[1])
  );
}

async function validReceipt(bytes: Buffer, mime: string) {
  try {
    if (mime === "application/pdf") return await validatePdf(bytes);
    const image = sharp(bytes, {
      limitInputPixels: 40000000,
      failOn: "warning",
    });
    const meta = await image.metadata();
    if ("image/" + meta.format !== mime || (meta.pages ?? 1) !== 1) return null;
    // Force decoding before retaining the original private document.
    await image
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp()
      .toBuffer();
  } catch {
    return null;
  }
  return true;
}
export async function stageReceipt(
  weddingId: string,
  user: PublicUser,
  name: string,
  mime: string,
  chunk: Buffer,
  total: number,
  offset: number,
  id: string | null,
) {
  if (
    !receiptTypes.includes(mime) ||
    !chunk.length ||
    total > receiptLimit ||
    offset + chunk.length > total
  )
    return null;
  const received = offset + chunk.length;
  const pending = received < total;
  const expiresAt = new Date(Date.now() + 86400000);
  if (id) {
    const scope = {
      _id: id,
      weddingId,
      uploaderId: user.id,
      mime,
      pending: true,
      received: offset,
      sizeBytes: total,
      expiresAt: { $gt: new Date() },
    };
    const previous = await ExpenseReceipt.findOne(scope).select("+bytes");
    if (!previous) return null;
    const bytes = Buffer.concat([previous.bytes, chunk]);
    if (!pending && !(await validReceipt(bytes, mime))) {
      await mongoose.connection.transaction(async (session) => {
        if (!(await lockWedding(user, weddingId, session, "expenseSequence")))
          return;
        await ExpenseReceipt.deleteOne(scope, { session });
        await reconcileReceipts(weddingId, session);
      });
      return null;
    }
    const result = await ExpenseReceipt.updateOne(
      { ...scope, expiresAt: { $gt: new Date() } },
      { $set: { bytes, received, pending } },
    );
    return result.matchedCount ? { id, pending } : null;
  }
  if (!pending && !(await validReceipt(chunk, mime))) return null;
  await ExpenseReceipt.init();
  return mongoose.connection.transaction(async (session) => {
    if (!(await lockWedding(user, weddingId, session, "expenseSequence")))
      return "denied" as const;
    if (!(await reconcileReceipts(weddingId, session, total, expiresAt)))
      return "quota" as const;
    const receipt = await new ExpenseReceipt({
      weddingId,
      uploaderId: user.id,
      name: filename(name, mime),
      mime,
      bytes: chunk,
      sizeBytes: total,
      received,
      pending,
      expiresAt,
    }).save({ session });
    return { id: String(receipt._id), pending };
  });
}
export async function readReceipt(
  weddingId: string,
  uploaderId: string,
  id: string,
) {
  return ExpenseReceipt.findOne({
    _id: id,
    pending: { $ne: true },
    weddingId,
    $or: [
      { expiresAt: { $exists: false } },
      { uploaderId, expiresAt: { $gt: new Date() } },
    ],
  }).select("+bytes");
}
export async function attachReceipt(
  weddingId: string,
  uploaderId: string,
  id: string,
  session: ClientSession,
) {
  const result = await ExpenseReceipt.updateOne(
    {
      _id: id,
      weddingId,
      uploaderId,
      pending: { $ne: true },
      expiresAt: { $gt: new Date() },
    },
    { $unset: { expiresAt: 1 } },
    { session },
  );
  if (result.matchedCount) await reconcileReceipts(weddingId, session);
  return result.matchedCount === 1;
}
export async function discardReceipt(
  weddingId: string,
  id: string,
  session: ClientSession,
) {
  await ExpenseReceipt.deleteOne({ _id: id, weddingId }, { session });
  await reconcileReceipts(weddingId, session);
}
