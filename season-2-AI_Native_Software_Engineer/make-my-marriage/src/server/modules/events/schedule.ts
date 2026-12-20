import "server-only";
import { createHash } from "node:crypto";
import mongoose, { type Types } from "mongoose";
import { Wedding } from "@/server/modules/wedding/models";
import { weddingTag, type WeddingData } from "@/lib/contracts/wedding";
import type { PublicUser } from "@/lib/contracts/auth";
import { Temporal } from "@js-temporal/polyfill";
import type { EventData, EventInput, EventQuery } from "@/lib/contracts/events";
import { WeddingEvent, type EventRecord } from "./model";

function clock(timezone: string) {
  const now = new Date();
  const today = Temporal.Instant.fromEpochMilliseconds(now.getTime())
    .toZonedDateTimeISO(timezone)
    .startOfDay();
  return { now, midnight: new Date(today.epochMilliseconds) };
}
export function publicEvent(
  record: EventRecord & { _id: Types.ObjectId; __v: number },
  timezone: string,
  at = clock(timezone),
): EventData {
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
    revision: record.__v,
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
    status:
      status === "CANCELLED"
        ? "CANCELLED"
        : status === "COMPLETED" ||
            (endsAt ? endsAt <= at.now : startsAt < at.midnight)
          ? "COMPLETED"
          : "UPCOMING",
    published,
  };
}
export function countEvents(weddingId: string) {
  return WeddingEvent.countDocuments({ weddingId }).exec();
}
export async function listEvents(
  wedding: WeddingData,
  { page, limit, q, status }: EventQuery,
) {
  const at = clock(wedding.timezone);
  const query = { weddingId: wedding.id };
  const search = q
    ? new RegExp(q.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&"), "i")
    : null;
  const completed = {
    $or: [
      { status: "COMPLETED" as const },
      { endsAt: { $lte: at.now } },
      { endsAt: null, startsAt: { $lt: at.midnight } },
    ],
  };
  const filter = {
    ...query,
    ...(search
      ? { $or: [{ name: search }, { "location.venueName": search }] }
      : {}),
    ...(status === "CANCELLED"
      ? { status }
      : status === "COMPLETED"
        ? { status: { $ne: "CANCELLED" as const }, $and: [completed] }
        : status === "UPCOMING"
          ? { status: "UPCOMING" as const, $nor: [completed] }
          : {}),
  };
  const [records, total] = await Promise.all([
    WeddingEvent.find(filter)
      .sort({ startsAt: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    WeddingEvent.countDocuments(filter),
  ]);
  return {
    data: records.map((record) => publicEvent(record, wedding.timezone, at)),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
export function retiredKeys() {
  return mongoose.connection.collection<{
    _id: string;
    weddingId: Types.ObjectId;
  }>("deletedEventKeys");
}
export function retiredKey(weddingId: string, key: string) {
  return createHash("sha256")
    .update(weddingId + ":" + key)
    .digest("hex");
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
    return publicEvent(record, wedding.timezone);
  }
  try {
    return await mongoose.connection.transaction(async (session) => {
      const previous = await lookup().session(session);
      if (previous) return replay(previous);
      if (
        await retiredKeys().findOne(
          {
            _id: retiredKey(weddingId, idempotencyKey),
            weddingId: new mongoose.Types.ObjectId(weddingId),
          },
          { session },
        )
      )
        return "conflict" as const;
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
      return publicEvent(event.toObject(), wedding.timezone);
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
