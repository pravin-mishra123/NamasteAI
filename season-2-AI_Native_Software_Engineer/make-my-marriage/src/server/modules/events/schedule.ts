import "server-only";
import { createHash } from "node:crypto";
import mongoose, { type Types } from "mongoose";
import { Wedding } from "@/server/modules/wedding/models";
import { weddingTag, type WeddingData } from "@/lib/contracts/wedding";
import type { PublicUser } from "@/lib/contracts/auth";
import { Temporal } from "@js-temporal/polyfill";
import type { EventData, EventInput, EventQuery } from "@/lib/contracts/events";
import { WeddingEvent, type EventRecord } from "./model";
import { User } from "../auth/models";
import { attachCover } from "./covers";

export async function activeCoordinator(
  weddingId: string,
  id: string,
  session: mongoose.ClientSession,
) {
  return User.exists({
    weddingId,
    _id: id,
    status: "ACTIVE",
    role: { $in: ["ADMIN", "MANAGER"] },
  }).session(session);
}

export function clock(timezone: string) {
  const now = new Date();
  const today = Temporal.Instant.fromEpochMilliseconds(now.getTime())
    .toZonedDateTimeISO(timezone)
    .startOfDay();
  return { now, midnight: new Date(today.epochMilliseconds) };
}
export function eventState(
  { status, startsAt, endsAt }: EventRecord,
  at: ReturnType<typeof clock>,
): Pick<EventData, "status" | "canReactivate"> {
  const ended =
    status === "COMPLETED" ||
    (endsAt ? endsAt <= at.now : startsAt < at.midnight);
  return {
    status:
      status === "CANCELLED" ? "CANCELLED" : ended ? "COMPLETED" : "UPCOMING",
    canReactivate: status === "CANCELLED" && !ended,
  };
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
    published,
  } = record;
  if (!location) throw new Error("Missing event location");
  return {
    revision: record.__v,
    coordinatorId: record.coordinatorId?.toString(),
    coverMediaId: record.coverMediaId?.toString(),
    coverPosition: record.coverPosition ?? undefined,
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
    ...eventState(record, at),
    published,
  };
}
export function countEvents(weddingId: string) {
  return WeddingEvent.countDocuments({ weddingId }).exec();
}
export function eventFilter(
  weddingId: string,
  { q, status }: EventQuery,
  at: ReturnType<typeof clock>,
) {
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
  return {
    weddingId,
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
}
export async function listEvents(wedding: WeddingData, query: EventQuery) {
  const { page, limit } = query;
  const at = clock(wedding.timezone);
  const filter = eventFilter(wedding.id, query, at);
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
      if (
        input.coordinatorId &&
        !(await activeCoordinator(weddingId, input.coordinatorId, session))
      )
        return "unavailable" as const;
      if (tag !== weddingTag(wedding)) return "stale" as const;
      // A read alone would allow a simultaneous timezone edit under snapshot isolation.
      const claim = await Wedding.updateOne(
        { _id: weddingId, status: "ACTIVE", __v: wedding.revision },
        { $inc: { eventSequence: 1 } },
        { session, timestamps: false },
      );
      if (!claim.matchedCount) return "stale" as const;
      if (
        input.coverMediaId &&
        !(await attachCover(
          new mongoose.Types.ObjectId(weddingId),
          input.coverMediaId,
          session,
        ))
      )
        return "cover" as const;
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
