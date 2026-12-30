import "server-only";
import mongoose, { Types, type ClientSession } from "mongoose";
import sharp from "sharp";
import { coverLimit, coverTypes } from "@/lib/contracts/events";

// Temporary private storage. No uploaded bytes enter event queries or public files.
const covers = () =>
  mongoose.connection.collection<{
    weddingId: Types.ObjectId;
    expiresAt?: Date;
    bytes: mongoose.mongo.Binary;
  }>("eventCovers");

export async function stageCover(wedding: string, mime: string, bytes: Buffer) {
  if (!coverTypes.includes(mime) || bytes.length > coverLimit || !bytes.length)
    return null;
  let preview: Buffer;
  try {
    const image = sharp(bytes, {
      limitInputPixels: 40_000_000,
      failOn: "warning",
    });
    const meta = await image.metadata();
    if ("image/" + meta.format !== mime || (meta.pages ?? 1) > 1) return null;
    preview = await image
      .rotate()
      .resize(1600, 900, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    return null;
  }
  const store = covers();
  await store.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  const { insertedId } = await store.insertOne({
    weddingId: new Types.ObjectId(wedding),
    bytes: new mongoose.mongo.Binary(preview),
    expiresAt: new Date(Date.now() + 86400000),
  });
  return String(insertedId);
}

export async function readCover(wedding: string, id: string) {
  const row = await covers().findOne({
    _id: new Types.ObjectId(id),
    weddingId: new Types.ObjectId(wedding),
    $or: [
      { expiresAt: { $exists: false } },
      { expiresAt: { $gt: new Date() } },
    ],
  });
  return row && new Uint8Array(row.bytes.buffer);
}

export async function attachCover(
  weddingId: Types.ObjectId,
  id: string,
  session: ClientSession,
) {
  const result = await covers().updateOne(
    { _id: new Types.ObjectId(id), weddingId, expiresAt: { $gt: new Date() } },
    { $unset: { expiresAt: 1 } },
    { session },
  );
  return result.matchedCount === 1;
}
export async function discardCover(
  weddingId: Types.ObjectId,
  id: Types.ObjectId,
  session: ClientSession,
) {
  await covers().deleteOne({ _id: id, weddingId }, { session });
}
