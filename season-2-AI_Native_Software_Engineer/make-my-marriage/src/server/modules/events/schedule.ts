import "server-only";
import { createHash } from "node:crypto";
import mongoose, { type Types } from "mongoose";
import { Wedding } from "@/server/modules/wedding/models";
import { weddingTag, type WeddingData } from "@/lib/contracts/wedding";
import type { PublicUser } from "@/lib/contracts/auth";
import type { EventData, EventInput } from "@/lib/contracts/events";
import { WeddingEvent, type EventRecord } from "./model";

function publicEvent(record: EventRecord & { _id: Types.ObjectId }): EventData {
  const {
    name,
    startsAt,
    endsAt,
    location,
    dressCode,
    description,
    status,
    published,
  } = record;
  if (!location) throw new Error("Missing event location");
  return {
    id: record._id.toString(),
    name,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt?.toISOString(),
    location: {
      city: location.city,
      venueName: location.venueName,
      addressLine1: location.addressLine1 ?? undefined,
      mapsUrl: location.mapsUrl ?? undefined,
    },
    dressCode: dressCode ?? undefined,
    description: description ?? undefined,
    status,
    published,
  };
}
export function countEvents(weddingId: string) {
  return WeddingEvent.countDocuments({ weddingId }).exec();
}
export async function listEvents(
  weddingId: string,
  { page, limit }: { page: number; limit: number },
) {
  const [records, total] = await Promise.all([
    WeddingEvent.find({ weddingId })
      .sort({ startsAt: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    countEvents(weddingId),
  ]);
  return {
    data: records.map(publicEvent),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
export async function createEvent(
  user: PublicUser,
  wedding: WeddingData,
  input: EventInput,
  idempotencyKey: string,
  tag: string,
) {
  if (!user.weddingId || !user.role || user.weddingId !== wedding.id)
    throw new Error("Missing organizer membership");
  const weddingId = user.weddingId;
  // The strict schema emits fields in a stable order. Normalize UTC precision too.
  const requestHash = createHash("sha256")
    .update(
      JSON.stringify({
        ...input,
        startsAt: new Date(input.startsAt).toISOString(),
        endsAt: input.endsAt ? new Date(input.endsAt).toISOString() : undefined,
      }),
    )
    .digest("hex");
  await WeddingEvent.init();
  const lookup = () =>
    WeddingEvent.findOne({ weddingId, idempotencyKey })
      .select("+requestHash")
      .lean();
  function replay(record: NonNullable<Awaited<ReturnType<typeof lookup>>>) {
    if (
      record.createdBy?.userId.toString() !== user.id ||
      record.requestHash !== requestHash
    )
      return "conflict" as const;
    return publicEvent(record);
  }
  try {
    return await mongoose.connection.transaction(async (session) => {
      const previous = await lookup().session(session);
      if (previous) return replay(previous);
      if (tag !== weddingTag(wedding)) return "stale" as const;
      // A read alone would allow a simultaneous timezone edit under snapshot isolation.
      const claim = await Wedding.updateOne(
        { _id: weddingId, status: "ACTIVE", __v: wedding.revision },
        { $inc: { eventSequence: 1 } },
        { session, timestamps: false },
      );
      if (!claim.matchedCount) return "stale" as const;
      const event = await new WeddingEvent({
        ...input,
        weddingId,
        idempotencyKey,
        requestHash,
        createdBy: { userId: user.id, displayName: user.name },
      }).save({ session });
      return publicEvent(event.toObject());
    });
  } catch (error) {
    if (
      error instanceof mongoose.mongo.MongoServerError &&
      error.code === 11000 &&
      error.keyPattern?.idempotencyKey
    ) {
      const previous = await lookup();
      if (previous) return replay(previous);
    }
    throw error;
  }
}
