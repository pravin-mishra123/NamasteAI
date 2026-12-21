import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { ClientSession, Types } from "mongoose";
import type { PublicUser } from "@/lib/contracts/auth";
import { connectDatabase } from "@/server/database/connection";
import { User, Session, type Account } from "@/server/modules/auth/models";

export const cookieName = "mmm_session";
export const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export function newSession() {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: digest(token),
    expiresAt: new Date(Date.now() + 7 * 86400000),
  };
}

export function publicUser(
  user: Pick<Account, "name" | "email" | "role" | "weddingId"> & {
    _id: Types.ObjectId;
  },
): PublicUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role ?? null,
    weddingId: user.weddingId?.toString() ?? null,
  };
}

export async function findAccount(token?: string) {
  if (!token || !/^[-\w]{43}$/.test(token)) return null;
  await connectDatabase();
  const session = await Session.findOne({
    tokenHash: digest(token),
    expiresAt: { $gt: new Date() },
    revokedAt: null,
  }).lean();
  if (!session) return null;
  const user = await User.findOne({
    _id: session.userId,
    status: "ACTIVE",
    credentialVersion: session.credentialVersion,
  }).lean();
  return user ? publicUser(user) : null;
}

export async function currentAccount() {
  return findAccount((await cookies()).get(cookieName)?.value);
}
// Only classify a cookie after authentication has failed. Never return
// account or wedding details for a revoked session.
export async function sessionFailure() {
  const raw = (await cookies()).get(cookieName)?.value;
  if (!raw || !/^[-\w]{43}$/.test(raw)) return "INVALID_SESSION";
  await connectDatabase();
  const record = await Session.findOne({ tokenHash: digest(raw) })
    .select("revocationReason expiresAt")
    .lean();
  if (!record || record.expiresAt <= new Date()) return "SESSION_EXPIRED";
  return record.revocationReason === "MANAGER_REMOVED"
    ? "ACCESS_REVOKED"
    : "INVALID_SESSION";
}
export async function revokeSession(token: string, session?: ClientSession) {
  await connectDatabase();
  return Session.updateOne(
    { tokenHash: digest(token), revokedAt: null },
    { $set: { revokedAt: new Date() } },
    { session },
  );
}
export const sessionCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
} as const;
export function validOrigin(request: Request) {
  return (
    !!process.env.APP_URL &&
    request.headers.get("origin") === new URL(process.env.APP_URL).origin
  );
}
