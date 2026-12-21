import "server-only";
import { argon2id, hash } from "argon2";
import mongoose from "mongoose";
import type { SignupInput } from "@/lib/contracts/auth";
import { digest, newSession, publicUser } from "@/server/auth/session";
import { connectDatabase } from "@/server/database/connection";
import { User, Session } from "./models";

export async function signup({
  name,
  email,
  password,
  invitationToken,
}: SignupInput & { invitationToken?: string }) {
  await connectDatabase();
  await Promise.all([User.init(), Session.init()]);
  const passwordHash = await hash(password, { type: argon2id });
  const { token, tokenHash, expiresAt } = newSession();
  try {
    const account = await mongoose.connection.transaction(async (session) => {
      const user = await new User({ name, email, passwordHash }).save({
        session,
      });
      await new Session({
        userId: user._id,
        credentialVersion: user.credentialVersion,
        tokenHash,
        signupInvitationHash: invitationToken
          ? digest(invitationToken)
          : undefined,
        expiresAt,
      }).save({ session });
      return publicUser(user);
    });
    return { account, token, expiresAt };
  } catch (error) {
    if (
      error instanceof mongoose.mongo.MongoServerError &&
      error.code === 11000 &&
      error.keyPattern?.email
    )
      return null;
    throw error;
  }
}
