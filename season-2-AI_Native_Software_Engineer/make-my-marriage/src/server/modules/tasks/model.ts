import "server-only";
import mongoose, { type Model, type InferSchemaType } from "mongoose";
// The deployment CLI loads this module directly with Node's TypeScript support.
import { priorities } from "../../../lib/contracts/tasks.ts";
const { Schema, model, models } = mongoose;
const id = Schema.Types.ObjectId;
const schema = new Schema(
  {
    weddingId: { type: id, required: true },
    title: { type: String, required: true, maxlength: 160 },
    description: String,
    categoryId: id,
    eventId: id,
    assigneeId: id,
    dueAt: Date,
    completedAt: Date,
    revision: { type: Number, default: 0 },
    deletedAt: Date,
    priority: {
      type: String,
      enum: priorities,
      required: true,
      default: "MEDIUM",
    },
    status: {
      type: String,
      enum: ["TODO", "IN_PROGRESS", "COMPLETED"] as const,
      default: "TODO",
      required: true,
    },
    createdBy: {
      userId: { type: id, required: true },
      displayName: { type: String, required: true },
    },
    idempotencyKey: { type: String, required: true },
    requestHash: { type: String, required: true },
    starterId: String,
    starterBatch: String,
  },
  { strict: "throw", timestamps: true },
);
schema.index({ weddingId: 1, createdAt: -1, _id: -1 });
schema.index({ weddingId: 1, eventId: 1 });
schema.index({ weddingId: 1, assigneeId: 1, status: 1, dueAt: 1 });
schema.index({ weddingId: 1, status: 1, dueAt: 1 });
schema.index(
  { weddingId: 1, starterId: 1 },
  { unique: true, partialFilterExpression: { starterId: { $type: "string" } } },
);
schema.index(
  { weddingId: 1, "createdBy.userId": 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: "string" } },
  },
);
export type TaskRecord = InferSchemaType<typeof schema>;
export const Task: Model<TaskRecord> =
  models.Task ?? model("Task", schema, "tasks");

const receiptSchema = new Schema(
  {
    weddingId: { type: id, required: true },
    userId: { type: id, required: true },
    idempotencyKey: { type: String, required: true },
    requestHash: { type: String, required: true },
    added: [String],
    alreadyAdded: [String],
  },
  { strict: "throw", timestamps: true },
);
receiptSchema.index(
  { weddingId: 1, userId: 1, idempotencyKey: 1 },
  { unique: true },
);
export const StarterReceipt: Model<InferSchemaType<typeof receiptSchema>> =
  models.StarterReceipt ??
  model("StarterReceipt", receiptSchema, "taskStarterReceipts");
