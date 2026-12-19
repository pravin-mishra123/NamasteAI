import "server-only";
import mongoose, { type Model, type InferSchemaType } from "mongoose";
const { Schema, models, model } = mongoose;

const schema = new Schema(
  {
    key: { type: String, required: true },
    windowStart: { type: Date, required: true },
    count: { type: Number, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true, strict: "throw" },
);
schema.index({ key: 1, windowStart: 1 }, { unique: true });
export const RateLimit: Model<InferSchemaType<typeof schema>> =
  models.RateLimit ?? model("RateLimit", schema, "rateLimits");
