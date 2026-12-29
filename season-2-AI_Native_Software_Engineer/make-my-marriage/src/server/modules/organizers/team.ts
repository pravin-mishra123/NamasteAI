import "server-only";
import mongoose, { type Types } from "mongoose";
import { randomBytes, createHash } from "node:crypto";
import type { Invite, InviteInput, Member } from "@/lib/contracts/organizers";
import type { PublicUser } from "@/lib/contracts/auth";
import { User } from "../auth/models";
import { Wedding } from "../wedding/models";
import { Invitation, InviteMail, type Grant } from "./models";
import { compose } from "./mail";

async function activeTeam(weddingId: string) {
  const wedding = await Wedding.findOne({ _id: weddingId, status: "ACTIVE" })
    .select("creatorId createdAt")
    .lean();
  if (!wedding) throw new Error("Inactive wedding");
  const users = await User.find({
    weddingId,
    status: "ACTIVE",
    role: { $in: ["ADMIN", "MANAGER"] },
  })
    .select("name email role roleRevision")
    .sort({ role: 1, name: 1 })
    .lean();
  return { users, wedding };
}

export async function coordinatorDirectory(weddingId: string) {
  const { users, wedding } = await activeTeam(weddingId);
  return users.map((user) => ({
    id: String(user._id),
    name: user.name,
    role: user.role!,
    isCreator: String(user._id) === String(wedding.creatorId),
  }));
}

export async function roster(weddingId: string): Promise<Member[]> {
  const { users, wedding } = await activeTeam(weddingId);
  const joins = await Invitation.find({ weddingId, status: "ACCEPTED" })
    .select("acceptedBy acceptedAt")
    .sort({ acceptedAt: 1 })
    .lean();
  const dates = new Map(
    joins.map((row) => [String(row.acceptedBy), row.acceptedAt?.toISOString()]),
  );
  return users.map((user) => {
    const id = String(user._id),
      isCreator = id === String(wedding.creatorId);
    return {
      id,
      name: user.name,
      email: user.email,
      role: user.role!,
      roleRevision: user.roleRevision ?? 0,
      isCreator,
      joinedAt: isCreator
        ? wedding.createdAt.toISOString()
        : (dates.get(id) ?? null),
    };
  });
}
function dto(row: Grant & { _id: Types.ObjectId }): Invite {
  const expiresAt = row.token!.expiresAt;
  return {
    id: String(row._id),
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.createdAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    status:
      row.status === "PENDING" && expiresAt <= new Date()
        ? "EXPIRED"
        : row.status,
  };
}
export async function pending(weddingId: string) {
  const rows = await Invitation.find({
    weddingId,
    status: "PENDING",
    "token.expiresAt": { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .lean();
  return rows.map(dto).filter((row) => row.status === "PENDING");
}
export async function historyPage(
  weddingId: string,
  page: number,
  limit: number,
) {
  const [rows, total] = await Promise.all([
    Invitation.find({ weddingId })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Invitation.countDocuments({ weddingId }),
  ]);
  return {
    data: rows.map(dto),
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}
export type Command =
  | { kind: "create"; input: InviteInput }
  | { kind: "resend"; id: string; key: string }
  | { kind: "revoke"; id: string };
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const receipt = (id: Types.ObjectId) =>
  ({
    kind: "queued",
    data: { operationId: String(id), queuedCount: 1, status: "QUEUED" },
  }) as const;
export async function manage(user: PublicUser, cmd: Command) {
  const weddingId = user.weddingId;
  if (!weddingId || user.role !== "ADMIN") return { kind: "denied" } as const;
  await Promise.all([Invitation.init(), InviteMail.init()]);
  return mongoose.connection.transaction(async (session) => {
    const actor = await User.exists({
      _id: user.id,
      weddingId,
      role: "ADMIN",
      status: "ACTIVE",
    }).session(session);
    if (!actor) return { kind: "denied" } as const;
    const dedupeKey =
      cmd.kind === "resend"
        ? digest([weddingId, user.id, "resend", cmd.id, cmd.key].join(":"))
        : randomBytes(32).toString("hex");
    if (cmd.kind === "resend") {
      const previous = await InviteMail.exists({
        weddingId,
        dedupeKey,
      }).session(session);
      if (previous) return receipt(previous._id);
    }
    const claim = await Wedding.updateOne(
      { _id: weddingId, status: "ACTIVE" },
      { $inc: { invitationSequence: 1 } },
      { session, timestamps: false },
    );
    if (!claim.matchedCount) return { kind: "denied" } as const;
    const now = new Date();
    const grant =
      cmd.kind === "create"
        ? new Invitation({ ...cmd.input, weddingId, invitedBy: user.id })
        : await Invitation.findOne({
            _id: cmd.id,
            weddingId,
            role: "MANAGER",
          }).session(session);
    if (!grant) return { kind: "missing" } as const;
    if (
      cmd.kind !== "create" &&
      (grant.status !== "PENDING" || grant.token!.expiresAt <= now)
    )
      return { kind: "changed" } as const;
    const cancelMail = () =>
      InviteMail.updateMany(
        {
          weddingId,
          organizerInvitationId: grant._id,
          status: { $in: ["PROCESSING", "PENDING"] },
        },
        { $set: { status: "CANCELLED" }, $unset: { payloadEncrypted: 1 } },
        { session },
      );
    if (cmd.kind === "revoke") {
      await cancelMail();
      grant.status = "REVOKED";
      await grant.save({ session });
      return { kind: "revoked" } as const;
    }
    if (
      await User.exists({
        weddingId,
        email: grant.email,
        status: "ACTIVE",
      }).session(session)
    )
      return { kind: "member" } as const;
    if (cmd.kind === "create") {
      const scope = {
        weddingId,
        email: grant.email,
        status: "PENDING" as const,
      };
      await Invitation.updateMany(
        { ...scope, "token.expiresAt": { $lte: now } },
        { $set: { status: "EXPIRED" } },
        { session },
      );
      if (await Invitation.exists(scope).session(session))
        return { kind: "duplicate" } as const;
    }
    const recent = {
      weddingId,
      type: "ORGANIZER_INVITE",
      createdAt: { $gte: new Date(Date.now() - 3600000) },
    };
    if (
      (await InviteMail.countDocuments(recent).session(session)) >= 50 ||
      (await InviteMail.countDocuments({
        ...recent,
        recipient: grant.email,
      }).session(session)) >= 5
    )
      return { kind: "limited" } as const;
    if (cmd.kind === "resend") await cancelMail();
    const token = randomBytes(32).toString("base64url");
    const hash = digest(token);
    grant.token = { hash, expiresAt: new Date(Date.now() + 7 * 86400000) };
    await grant.save({ session });
    const job = await new InviteMail({
      weddingId,
      organizerInvitationId: grant._id,
      dedupeKey,
      tokenHash: hash,
      recipient: grant.email,
      payloadEncrypted: compose(grant.name, grant.email, token),
      nextAttemptAt: now,
    }).save({ session });
    return cmd.kind === "create"
      ? ({
          kind: "created",
          jobId: String(job._id),
          data: dto(grant.toObject()),
        } as const)
      : receipt(job._id);
  });
}
