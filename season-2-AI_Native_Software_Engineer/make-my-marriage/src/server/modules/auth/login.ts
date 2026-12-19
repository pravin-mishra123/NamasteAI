import "server-only";
import { verify, hash } from "argon2";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import type { LoginInput } from "@/lib/contracts/auth";
import { newSession, publicUser, revokeSession } from "@/server/auth/session";
import { connectDatabase } from "@/server/database/connection";
import { User, Session } from "./models";

// Keep password verification work comparable for unknown email addresses.
let fallback: Promise<string> | undefined;
export async function login(
  { email, password }: LoginInput,
  previousToken?: string,
) {
  await connectDatabase();
  const user = await User.findOne({ email }).select("+passwordHash").lean();
  fallback ??= hash(randomBytes(32));
  const dummy = await fallback;
  const valid = await verify(user?.passwordHash ?? dummy, password);
  if (!valid || !user || user.status !== "ACTIVE") return null;
  const { token, tokenHash, expiresAt } = newSession();
  await mongoose.connection.transaction(async (session) => {
    if (previousToken) await revokeSession(previousToken, session);
    await new Session({
      tokenHash,
      expiresAt,
      userId: user._id,
      credentialVersion: user.credentialVersion,
    }).save({ session });
  });
  return { token, expiresAt, account: publicUser(user) };
}
