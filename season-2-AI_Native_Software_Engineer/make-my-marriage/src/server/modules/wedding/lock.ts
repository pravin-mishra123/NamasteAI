import "server-only";
import type mongoose from "mongoose";
import type { PublicUser } from "@/lib/contracts/auth";
import { User } from "../auth/models";
import { Wedding } from "./models";
export async function lockWedding(
  user: PublicUser,
  weddingId: string,
  session: mongoose.ClientSession,
  sequence: "taskSequence" | "expenseSequence" = "taskSequence",
  adminOnly = false,
) {
  // Serialize with event changes and Manager removal before validating links.
  const root = await Wedding.findOneAndUpdate(
    { _id: weddingId, status: "ACTIVE" },
    { $inc: { [sequence]: 1 } },
    { session, timestamps: false },
  )
    .select("timezone")
    .lean();
  if (!root) return null;
  const active = {
    weddingId,
    status: "ACTIVE",
    role: adminOnly ? "ADMIN" : { $in: ["ADMIN", "MANAGER"] as const },
  } as const;
  if (!(await User.exists({ ...active, _id: user.id }).session(session)))
    return null;
  return root;
}
