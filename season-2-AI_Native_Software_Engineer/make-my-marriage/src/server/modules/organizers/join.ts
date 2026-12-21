import "server-only";
import { cookies } from "next/headers";
import { hash, verify } from "argon2";
import mongoose from "mongoose";
import { z } from "zod";
import { signupSchema } from "@/lib/contracts/auth";
import { invitationToken, type Preview } from "@/lib/contracts/join";
import {
  cookieName,
  digest,
  newSession,
  publicUser,
  sessionCookieOptions,
  validOrigin,
} from "@/server/auth/session";
import { responses, readJson } from "@/server/http/json";
import { invitationLimit, organizerLimit } from "@/server/security/auth-limit";
import { User, Session } from "../auth/models";
import { Wedding } from "../wedding/models";
import { Invitation, InviteMail } from "./models";

const preview = z.strictObject({ token: invitationToken });
const acceptance = preview.extend({
  freshPassword: signupSchema.shape.password.optional(),
  sessionTag: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
});

async function identity() {
  const raw = (await cookies()).get(cookieName)?.value;
  if (!raw) return null;
  const session = await Session.findOne({
    tokenHash: digest(raw),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).lean();
  if (!session) return null;
  const user = await User.findOne({
    _id: session.userId,
    status: "ACTIVE",
    credentialVersion: session.credentialVersion,
  }).lean();
  return user ? { session, user } : null;
}

class Changed extends Error {}

async function consume(
  tokenHash: string,
  caller: NonNullable<Awaited<ReturnType<typeof identity>>>,
  passwordHash?: string,
) {
  const { user, session: current } = caller;
  const replacement = newSession();
  const account = await mongoose.connection.transaction(async (session) => {
    const active = await Session.findOneAndUpdate(
      { _id: current._id, revokedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { revokedAt: new Date() } },
      { session },
    );
    if (!active) throw new Changed();
    const grant = await Invitation.findOneAndUpdate(
      {
        "token.hash": tokenHash,
        "token.expiresAt": { $gt: new Date() },
        role: "MANAGER",
        status: "PENDING",
        email: user.email,
      },
      {
        $set: {
          status: "ACCEPTED",
          acceptedBy: user._id,
          acceptedAt: new Date(),
        },
      },
      { session },
    );
    if (!grant) throw new Changed();
    const root = await Wedding.updateOne(
      { _id: grant.weddingId, status: "ACTIVE" },
      { $inc: { invitationSequence: 1 } },
      { session, timestamps: false },
    );
    if (!root.matchedCount) throw new Changed();
    const updated = await User.findOneAndUpdate(
      {
        _id: user._id,
        email: grant.email,
        credentialVersion: current.credentialVersion,
        status: "ACTIVE",
        weddingId: null,
        role: null,
      },
      {
        $set: {
          weddingId: grant.weddingId,
          role: "MANAGER",
          ...(passwordHash ? { passwordHash } : {}),
        },
        $inc: { credentialVersion: 1 },
      },
      { session, returnDocument: "after" },
    );
    if (!updated) throw new Changed();
    await Session.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { session },
    );
    await new Session({
      userId: user._id,
      credentialVersion: updated.credentialVersion,
      tokenHash: replacement.tokenHash,
      expiresAt: replacement.expiresAt,
    }).save({ session });
    await InviteMail.updateMany(
      {
        weddingId: grant.weddingId,
        organizerInvitationId: grant._id,
        status: { $in: ["PENDING", "PROCESSING"] },
      },
      { $set: { status: "CANCELLED" }, $unset: { payloadEncrypted: 1 } },
      { session },
    );
    return publicUser(updated);
  });
  return { account, replacement };
}

export async function join(request: Request, accept: boolean) {
  const { ok, fail, unavailable } = responses();
  const changed = () =>
    fail(409, "INVITATION_CHANGED", "Check your invitation again.");
  const invalid = () =>
    fail(404, "INVALID_LINK", "This invitation link is invalid.");
  function limited(seconds: number) {
    const response = fail(
      429,
      "RATE_LIMITED",
      "Too many requests. Please try again later.",
    );
    response.headers.set("Retry-After", String(seconds));
    return response;
  }
  try {
    if (!validOrigin(request))
      return fail(403, "FORBIDDEN", "Invalid request origin.");
    if (
      !/^application\/json(?:;|$)/i.test(
        request.headers.get("content-type") ?? "",
      )
    )
      return fail(415, "INVALID_BODY", "Send JSON.");
    const body = await readJson(request);
    if (body.status !== 200)
      return fail(body.status, "INVALID_BODY", "Invalid request.");
    const parsed = (accept ? acceptance : preview).safeParse(body.value);
    if (!parsed.success)
      return fail(400, "INVALID_INPUT", "Check your invitation and password.");
    const retry = await invitationLimit(request.headers);
    if (retry) return limited(retry);
    const caller = await identity();
    if (accept && !caller)
      return fail(401, "INVALID_SESSION", "Sign in to continue.");
    if (caller) {
      const wait = await organizerLimit(String(caller.user._id));
      if (wait) return limited(wait);
    }
    const tokenHash = digest(parsed.data.token);
    const grant = await Invitation.findOne({
      "token.hash": tokenHash,
      role: "MANAGER",
    }).lean();
    if (!grant) return invalid();
    const account = caller ? publicUser(caller.user) : undefined;
    if (grant.status === "ACCEPTED") {
      if (
        !account ||
        String(grant.acceptedBy) !== account.id ||
        account.weddingId !== String(grant.weddingId) ||
        account.role !== "MANAGER"
      )
        return invalid();
      if (accept) return changed();
    } else {
      if (grant.status === "REVOKED")
        return fail(410, "REVOKED", "This invitation was revoked.");
      if (grant.status === "EXPIRED" || grant.token!.expiresAt <= new Date())
        return fail(410, "EXPIRED", "This invitation has expired.");
    }
    const wedding = await Wedding.findOne({
      _id: grant.weddingId,
      status: "ACTIVE",
    })
      .select("name")
      .lean();
    if (!wedding) return invalid();
    const data: Preview = { weddingName: wedding.name, role: "MANAGER" };
    if (!caller || !account) return ok(data);
    data.account = account;
    data.step =
      grant.status === "ACCEPTED"
        ? "accepted"
        : account.email !== grant.email
          ? "mismatch"
          : account.weddingId
            ? "conflict"
            : caller.session.signupInvitationHash === tokenHash
              ? "confirm"
              : "secure";
    // Scope this comparison value to one invitation and one login. It is
    // never used to authenticate a request or look up a session.
    if (data.step === "secure")
      data.sessionTag = digest(tokenHash + ":" + caller.session._id.toString());
    if (!accept) return ok(data);
    if (
      "sessionTag" in parsed.data &&
      parsed.data.sessionTag !== data.sessionTag
    )
      return fail(409, "SESSION_CHANGED", "Check your account again.");
    if (data.step === "mismatch")
      return fail(403, "EMAIL_MISMATCH", "Switch to the invited account.");
    if (data.step === "conflict")
      return fail(409, "ALREADY_MEMBER", "You already belong to a wedding.");
    let passwordHash: string | undefined;
    if (data.step === "secure") {
      const password =
        "freshPassword" in parsed.data ? parsed.data.freshPassword : undefined;
      if (typeof password !== "string")
        return fail(400, "PASSWORD_REQUIRED", "Set a new password.");
      const credentials = await User.findById(account.id)
        .select("+passwordHash")
        .lean();
      if (!credentials) return changed();
      if (await verify(credentials.passwordHash, password))
        return fail(
          400,
          "PASSWORD_REUSED",
          "Choose a password different from your current one.",
        );
      passwordHash = await hash(password);
    }
    const result = await consume(tokenHash, caller, passwordHash);
    const response = ok(result.account);
    response.cookies.set(cookieName, result.replacement.token, {
      ...sessionCookieOptions,
      expires: result.replacement.expiresAt,
    });
    return response;
  } catch (error) {
    return error instanceof Changed ? changed() : unavailable();
  }
}
