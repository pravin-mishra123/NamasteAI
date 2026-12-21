import "server-only";
import mongoose from "mongoose";
import type { PublicUser } from "@/lib/contracts/auth";
import { membershipTag } from "@/lib/contracts/organizers";
import { User, Session } from "../auth/models";
import { Wedding } from "../wedding/models";
import { Invitation } from "./models";

export async function removeManager(
  actor: PublicUser,
  id: string,
  expected: string,
) {
  if (actor.role !== "ADMIN" || !actor.weddingId || actor.id === id)
    return "denied";
  const weddingId = new mongoose.Types.ObjectId(actor.weddingId);
  const manager = {
    _id: id,
    weddingId,
    status: "ACTIVE",
    role: "MANAGER",
  } as const;
  return mongoose.connection.transaction(async (session) => {
    if (
      !(await User.exists({
        _id: actor.id,
        weddingId,
        status: "ACTIVE",
        role: "ADMIN",
      }).session(session))
    )
      return "denied";
    const target = await User.exists(manager).session(session);
    if (!target) return "missing";
    const last = await Invitation.findOne({
      weddingId,
      acceptedBy: target._id,
      status: "ACCEPTED",
    })
      .sort({ acceptedAt: -1 })
      .select("acceptedAt")
      .session(session)
      .lean();
    if (expected !== membershipTag(last?.acceptedAt?.toISOString() ?? null))
      return "stale";
    // Serialize against joins, wedding edits and event writes on the same root.
    const root = await Wedding.updateOne(
      { _id: weddingId, status: "ACTIVE", creatorId: { $ne: target._id } },
      { $inc: { __v: 1 } },
      { session, timestamps: false },
    );
    if (!root.matchedCount) return "denied";
    const updated = await User.updateOne(
      manager,
      { $set: { role: null, weddingId: null }, $inc: { credentialVersion: 1 } },
      { session },
    );
    if (!updated.matchedCount) throw new Error("Manager membership changed");
    await Session.updateMany(
      { userId: target._id, revokedAt: null },
      { $set: { revokedAt: new Date(), revocationReason: "MANAGER_REMOVED" } },
      { session },
    );
    // Optional links from the database contract. Preserve authorship and content.
    await mongoose.connection
      .collection("tasks")
      .updateMany(
        { weddingId, assigneeId: target._id },
        { $unset: { assigneeId: 1 } },
        { session },
      );
    await mongoose.connection
      .collection("events")
      .updateMany(
        { weddingId, coordinatorId: target._id },
        { $unset: { coordinatorId: 1 } },
        { session },
      );
    return "removed";
  });
}
