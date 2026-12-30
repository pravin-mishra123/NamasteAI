import "server-only";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import type { PublicUser } from "@/lib/contracts/auth";
import {
  storedWedding,
  weddingTag,
  type weddingPatch,
  type WeddingInput,
  type WeddingData,
} from "@/lib/contracts/wedding";
import { User } from "../auth/models";
import { Category, Wedding, Website } from "./models";
import type { z } from "zod";

export async function websiteStatus(user: PublicUser) {
  if (!user.weddingId || !user.role) return null;
  return (
    (
      await Website.findOne({ weddingId: user.weddingId })
        .select("status")
        .lean()
    )?.status ?? null
  );
}

export async function editWedding(
  user: PublicUser,
  patch: z.output<typeof weddingPatch>,
  tag: string,
) {
  if (!user.weddingId || !user.role) return null;
  const revision = Number(/-(\d+)"$/.exec(tag)?.[1]);
  if (
    !Number.isSafeInteger(revision) ||
    tag !== weddingTag({ id: user.weddingId, revision })
  )
    return null;
  const { location, ...details } = patch;
  const set: Record<string, string> = { ...details };
  const unset: Record<string, 1> = {};
  // Update only validated leaf paths so other stored location metadata survives.
  for (const [key, value] of Object.entries(location ?? {})) {
    if (value === null) unset["location." + key] = 1;
    else if (value !== undefined) set["location." + key] = value;
  }
  if (details.description === "") {
    delete set.description;
    unset.description = 1;
  }
  const result = await Wedding.findOneAndUpdate(
    { _id: user.weddingId, status: "ACTIVE", __v: revision },
    { $set: set, $unset: unset, $inc: { __v: 1 } },
    { runValidators: true, returnDocument: "after" },
  ).lean();
  return result ? publicWedding(result) : null;
}

export const defaults = {
  TASK: [
    "Planning",
    "Invitations",
    "Ceremonies",
    "Venue",
    "Catering",
    "Decorations",
    "Photography",
    "Entertainment",
    "Shopping",
    "Other",
  ],
  EXPENSE: ["Venue", "Catering", "Decor", "Photography", "Other"],
  VENDOR: ["Venue", "Catering", "Decor", "Photography", "Other"],
};

// Callers have already connected and resolved the live account from the cookie.
export async function currentWedding(
  user: PublicUser,
): Promise<WeddingData | null> {
  if (!user.weddingId || !user.role) return null;
  const record = await Wedding.findOne({
    _id: user.weddingId,
    status: "ACTIVE",
  }).lean();
  // Removal advances the root revision. Check membership after reading it
  // so a request authenticated just before removal cannot use the new revision.
  if (
    user.role === "MANAGER" &&
    !(await User.exists({
      _id: user.id,
      weddingId: user.weddingId,
      role: "MANAGER",
      status: "ACTIVE",
    }))
  )
    return null;
  return record ? publicWedding(record) : null;
}

function publicWedding(record: {
  _id: mongoose.Types.ObjectId;
  __v: number;
}): WeddingData {
  return {
    id: record._id.toString(),
    revision: record.__v,
    ...storedWedding.parse(record),
  };
}

export async function createWedding(
  user: PublicUser,
  input: WeddingInput,
): Promise<WeddingData | null> {
  if (user.weddingId) return null;
  await Promise.all([Wedding.init(), Website.init(), Category.init()]);
  const base = [input.brideName, "weds", input.groomName, input.weddingDate]
    .join("-")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-/, "");
  for (let attempt = 0; ; attempt++) {
    const slug = attempt ? base + "-" + randomBytes(5).toString("hex") : base;
    try {
      return await mongoose.connection.transaction(async (session) => {
        const weddingId = new mongoose.Types.ObjectId();
        const claim = await User.updateOne(
          { _id: user.id, status: "ACTIVE", weddingId: null, role: null },
          { $set: { weddingId, role: "ADMIN" } },
          { session },
        );
        if (!claim.modifiedCount) return null;
        await new Wedding({
          ...input,
          _id: weddingId,
          creatorId: user.id,
        }).save({ session });
        await new Website({ weddingId, slug }).save({ session });
        await Category.insertMany(
          Object.entries(defaults).flatMap(([kind, names]) =>
            names.map((name) => ({
              weddingId,
              kind,
              name,
              normalizedName: name.toLowerCase(),
              isDefault: true,
            })),
          ),
          { session },
        );
        return { ...input, id: weddingId.toString(), revision: 0 };
      });
    } catch (error) {
      // A duplicate key aborts the transaction. Retry the whole unit only for slug collisions.
      if (
        attempt >= 3 ||
        !(
          error instanceof mongoose.mongo.MongoServerError &&
          error.code === 11000 &&
          error.keyPattern?.slug
        )
      )
        throw error;
    }
  }
}
