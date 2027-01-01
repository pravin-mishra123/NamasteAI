import "server-only";
import mongoose, { type Model, type InferSchemaType } from "mongoose";
const { Schema, models, model } = mongoose;
const ref = { type: Schema.Types.ObjectId, required: true };
const required = { type: String, required: true, trim: true };
const schema = new Schema(
  {
    weddingId: { ...ref, immutable: true },
    title: { ...required, maxlength: 160 },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },
    currency: { type: String, enum: ["INR"], default: "INR" },
    categoryId: ref,
    expenseDate: {
      ...required,
      validate: (value: string) =>
        /^\d{4}-\d\d-\d\d$/.test(value) &&
        Number.isFinite(Date.parse(value)) &&
        new Date(value).toISOString().startsWith(value),
    },
    eventId: Schema.Types.ObjectId,
    paidBy: { ...required, maxlength: 160 },
    notes: { type: String, maxlength: 2000 },
    createdBy: { userId: ref, displayName: required },
    idempotencyKey: required,
    requestHash: required,
  },
  { timestamps: true, strict: "throw" },
);
schema.index({ weddingId: 1, expenseDate: -1, _id: -1 });
schema.index({ weddingId: 1, categoryId: 1, expenseDate: -1 });
schema.index({ weddingId: 1, eventId: 1 });
schema.index(
  { weddingId: 1, "createdBy.userId": 1, idempotencyKey: 1 },
  { unique: true },
);
export type ExpenseRecord = InferSchemaType<typeof schema>;
export const Expense: Model<ExpenseRecord> =
  models.Expense ?? model("Expense", schema, "expenses");
