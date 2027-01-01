import "server-only";
import mongoose, { type ClientSession, Types } from "mongoose";
import { eventTag, type EventPatch } from "@/lib/contracts/events";
import type { WeddingData } from "@/lib/contracts/wedding";
import { Wedding } from "../wedding/models";
import { WeddingEvent } from "./model";
import { attachCover, discardCover } from "./covers";
import {
  clock,
  activeCoordinator,
  eventState,
  publicEvent,
  retiredKey,
  retiredKeys,
} from "./schedule";

export function validEventId(id: string) {
  return /^[a-f0-9]{24}$/i.test(id);
}
export async function findEvent(wedding: WeddingData, id: string) {
  if (!validEventId(id)) return null;
  const event = await WeddingEvent.findOne({
    _id: id,
    weddingId: wedding.id,
  }).lean();
  return event ? publicEvent(event, wedding.timezone) : null;
}
async function dependencies(
  weddingId: Types.ObjectId,
  eventId: Types.ObjectId,
  session: ClientSession,
) {
  const links: [string, mongoose.mongo.Filter<mongoose.mongo.Document>][] = [
    ["tasks", { eventId }],
    ["expenses", { eventId, deletedAt: null }],
    ["vendors", { eventIds: eventId }],
    [
      "guests",
      {
        $or: [
          { invitedEventIds: eventId },
          { "rsvp.attendingEventIds": eventId },
        ],
      },
    ],
    ["websites", { eventIds: eventId }],
    ["albums", { eventId }],
    ["liveStreams", { eventId }],
  ];
  const counts: { field: string; message: string }[] = [];
  for (const [field, match] of links) {
    const count = await mongoose.connection
      .collection(field)
      .countDocuments({ weddingId, ...match }, { session });
    if (count) counts.push({ field, message: String(count) });
  }
  return counts;
}
export async function changeEvent(
  wedding: WeddingData,
  id: string,
  tag: string,
  patch: EventPatch | null,
) {
  const weddingId = new Types.ObjectId(wedding.id);
  const scope = { weddingId, _id: new Types.ObjectId(id) };
  return mongoose.connection.transaction(async (session) => {
    const current = await WeddingEvent.findOne(scope)
      .select("+idempotencyKey")
      .session(session)
      .lean();
    if (!current) return { kind: "missing" } as const;
    if (
      patch &&
      "coordinatorId" in patch &&
      patch.coordinatorId &&
      !(await activeCoordinator(wedding.id, patch.coordinatorId, session))
    )
      return { kind: "unavailable" } as const;
    if (eventTag({ id, revision: current.__v }, wedding.revision) !== tag)
      return { kind: "stale" } as const;
    if (patch) {
      const state = eventState(current, clock(wedding.timezone));
      const restoring = "status" in patch && patch.status === "UPCOMING";
      const hiding =
        "published" in patch &&
        !patch.published &&
        state.status === "COMPLETED";
      if (
        restoring
          ? !state.canReactivate
          : !hiding && state.status !== "UPCOMING"
      )
        return { kind: "locked" } as const;
    }
    const claim = await Wedding.updateOne(
      { _id: weddingId, status: "ACTIVE", __v: wedding.revision },
      { $inc: { eventSequence: 1 } },
      { session, timestamps: false },
    );
    if (!claim.matchedCount) return { kind: "stale" } as const;
    const filter = { ...scope, __v: current.__v };
    if (!patch) {
      const links = await dependencies(weddingId, scope._id, session);
      if (links.length) return { kind: "linked", links } as const;
      const result = await WeddingEvent.deleteOne(filter, { session });
      if (!result.deletedCount) return { kind: "stale" } as const;
      if (current.coverMediaId)
        await discardCover(weddingId, current.coverMediaId, session);
      if (current.idempotencyKey)
        await retiredKeys().insertOne(
          { _id: retiredKey(wedding.id, current.idempotencyKey), weddingId },
          { session },
        );
      return { kind: "deleted" } as const;
    }
    const set: Record<string, string | boolean | number> = {},
      unset: Record<string, 1> = {};
    if ("published" in patch) {
      set.published = patch.published;
    } else if ("status" in patch) {
      set.status = patch.status;
      set.published = false;
    } else {
      const start = patch.startsAt
        ? new Date(patch.startsAt)
        : current.startsAt;
      const end =
        patch.endsAt === undefined
          ? current.endsAt
          : patch.endsAt
            ? new Date(patch.endsAt)
            : null;
      if (end && end <= start) return { kind: "invalid" } as const;
      const cover =
        patch.coverMediaId === undefined
          ? current.coverMediaId
          : patch.coverMediaId;
      if (!cover && patch.coverPosition != null)
        return { kind: "cover" } as const;
      if (
        patch.coverMediaId !== undefined &&
        patch.coverMediaId !== current.coverMediaId?.toString()
      ) {
        if (patch.coverPosition === undefined) unset.coverPosition = 1;
        if (
          patch.coverMediaId &&
          !(await attachCover(weddingId, patch.coverMediaId, session))
        )
          return { kind: "cover" } as const;
        if (current.coverMediaId)
          await discardCover(weddingId, current.coverMediaId, session);
      }
      const { location, ...values } = patch;
      function assign(key: string, value: string | number | null | undefined) {
        if (value == null) unset[key] = 1;
        else set[key] = value;
      }
      for (const [key, value] of Object.entries(values)) assign(key, value);
      for (const [key, value] of Object.entries(location ?? {}))
        assign("location." + key, value);
    }
    const updated = await WeddingEvent.findOneAndUpdate(
      filter,
      { $set: set, $unset: unset, $inc: { __v: 1 } },
      { session, returnDocument: "after", runValidators: true },
    ).lean();
    return updated
      ? ({
          kind: "saved",
          event: publicEvent(updated, wedding.timezone),
        } as const)
      : ({ kind: "stale" } as const);
  });
}
