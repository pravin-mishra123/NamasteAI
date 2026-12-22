import "server-only";
import mongoose, { type ClientSession, type Types } from "mongoose";
import type { PublicUser } from "@/lib/contracts/auth";
import { membershipTag, type Member } from "@/lib/contracts/organizers";
import { User } from "../auth/models";
import { Wedding } from "../wedding/models";
import { Invitation } from "./models";

export async function currentTag(
  weddingId: Types.ObjectId,
  target: { _id: Types.ObjectId; roleRevision?: number | null },
  session: ClientSession,
) {
  const last = await Invitation.findOne({
    weddingId,
    acceptedBy: target._id,
    status: "ACCEPTED",
  })
    .sort({ acceptedAt: -1 })
    .select("acceptedAt")
    .session(session)
    .lean();
  return membershipTag(
    last?.acceptedAt?.toISOString() ?? null,
    target.roleRevision ?? 0,
  );
}

export async function changeRole(
  actor: PublicUser,
  id: string,
  role: Member["role"],
  tag: string,
) {
  if (!actor.weddingId || actor.role !== "ADMIN" || actor.id === id)
    return "denied";
  const weddingId = new mongoose.Types.ObjectId(actor.weddingId);
  return mongoose.connection.transaction(async (session) => {
    const scope = { weddingId, status: "ACTIVE" } as const;
    const root = {
      _id: weddingId,
      creatorId: actor.id,
      status: "ACTIVE",
    } as const;
    if (
      !(await Wedding.exists(root).session(session)) ||
      !(await User.exists({ ...scope, _id: actor.id, role: "ADMIN" }).session(
        session,
      ))
    )
      return "denied";
    const target = await User.findOne({ ...scope, _id: id })
      .select("role roleRevision")
      .session(session)
      .lean();
    if (!target || !target.role) return "missing";
    if (
      target.role === role ||
      tag !== (await currentTag(weddingId, target, session))
    )
      return "stale";
    if (
      role === "ADMIN" &&
      (await User.exists({
        ...scope,
        role: "ADMIN",
        _id: { $ne: actor.id },
      }).session(session))
    )
      return "limit";
    // Competing promotions update different users. Writing the shared root
    // forces one transaction to retry with a fresh view of the Admin count.
    const lock = await Wedding.updateOne(
      root,
      { $inc: { invitationSequence: 1 } },
      { session, timestamps: false },
    );
    if (!lock.matchedCount) return "denied";
    if (role === "ADMIN") {
      // A replacement must also retire the disabled grant. A concurrent
      // reactivation writes the same user and forces a transaction retry.
      await User.updateMany(
        {
          weddingId,
          status: "DISABLED",
          role: "ADMIN",
          _id: { $ne: actor.id },
        },
        { $set: { role: "MANAGER" }, $inc: { roleRevision: 1 } },
        { session },
      );
    }
    const update = await User.updateOne(
      { ...scope, _id: id, role: target.role },
      { $set: { role }, $inc: { roleRevision: 1 } },
      { session },
    );
    if (!update.matchedCount) throw new Error("Membership changed");
    return "updated";
  });
}
