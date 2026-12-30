import "server-only";
import mongoose, { type Model, type InferSchemaType } from "mongoose";
const { Schema, model, models } = mongoose;
const text = { type: String, required: true };
const schema = new Schema(
  {
    weddingId: { type: Schema.Types.ObjectId, required: true },
    coordinatorId: Schema.Types.ObjectId,
    coverMediaId: Schema.Types.ObjectId,
    coverPosition: { type: Number, min: 0, max: 100 },
    idempotencyKey: { type: String, required: true, select: false },
    requestHash: { type: String, required: true, select: false },
    name: text,
    startsAt: { type: Date, required: true },
    endsAt: Date,
    location: {
      venueName: text,
      city: text,
      addressLine1: String,
      mapsUrl: String,
    },
    description: String,
    dressCode: String,
    status: {
      type: String,
      enum: ["UPCOMING", "COMPLETED", "CANCELLED"] as const,
      required: true,
      default: "UPCOMING",
    },
    published: { type: Boolean, required: true, default: false },
    createdBy: {
      userId: { type: Schema.Types.ObjectId, required: true },
      displayName: text,
    },
  },
  { strict: "throw", timestamps: true },
);
schema.index({ weddingId: 1, startsAt: 1, _id: 1 });
schema.index(
  { weddingId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: "string" } },
  },
);
schema.index({ weddingId: 1, status: 1, startsAt: 1 });
export type EventRecord = InferSchemaType<typeof schema>;
export const WeddingEvent: Model<EventRecord> =
  process.env.NODE_ENV === "development"
    ? model("WeddingEvent", schema, "events", { overwriteModels: true })
    : (models.WeddingEvent ?? model("WeddingEvent", schema, "events"));
