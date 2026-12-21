import mongoose from "mongoose";
import { expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));

test("development reload replaces a cached session schema from before organizer invitations", async () => {
  vi.stubEnv("NODE_ENV", "development");
  try {
    const stale = mongoose.model(
      "Session",
      new mongoose.Schema(
        {
          userId: mongoose.Schema.Types.ObjectId,
          tokenHash: String,
          credentialVersion: Number,
          expiresAt: Date,
        },
        { strict: "throw" },
      ),
    );
    const { Session } = await import("@/server/modules/auth/models");
    expect(Session).not.toBe(stale);
    const session = new Session({
      userId: new mongoose.Types.ObjectId(),
      tokenHash: "test",
      credentialVersion: 1,
      expiresAt: new Date(Date.now() + 60000),
      signupInvitationHash: undefined,
    });
    await session.validate();
    session.signupInvitationHash = "invitation";
    session.revocationReason = "MANAGER_REMOVED";
    expect(session.toObject()).toMatchObject({
      signupInvitationHash: "invitation",
      revocationReason: "MANAGER_REMOVED",
    });
  } finally {
    vi.unstubAllEnvs();
    mongoose.deleteModel(/^(User|Session)$/);
  }
});
