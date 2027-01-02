import "server-only";
import mongoose, { type Model, type InferSchemaType } from "mongoose";
const { Schema, models, model } = mongoose;
const ref = { type: Schema.Types.ObjectId, required: true };
const required = { type: String, required: true, trim: true };
const paymentFields = {
  title: { ...required, maxlength: 160 },
  amountPaise: {
    type: Number,
    required: true,
    min: 1,
    validate: Number.isSafeInteger,
  },
  categoryId: ref,
  expenseDate: {
    ...required,
    validate: (value: string) =>
      /^\d{4}-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().startsWith(value),
  },
  eventId: Schema.Types.ObjectId,
  receiptMediaId: Schema.Types.ObjectId,
  paidBy: { ...required, maxlength: 160 },
  notes: { type: String, maxlength: 2000 },
} as const;
const schema = new Schema(
  {
    weddingId: { ...ref, immutable: true },
    ...paymentFields,
    currency: { type: String, enum: ["INR"], default: "INR" },
    creationSnapshot: {
      type: new Schema(paymentFields, { _id: false, strict: "throw" }),
      immutable: true,
      select: false,
    },
    createdBy: { userId: ref, displayName: required },
    idempotencyKey: required,
    revision: { type: Number, default: 0 },
    deletedAt: Date,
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
const receiptSchema = new Schema(
  {
    weddingId: ref,
    uploaderId: ref,
    name: required,
    mime: required,
    bytes: { type: Buffer, required: true, select: false },
    expiresAt: Date,
    sizeBytes: Number,
    pending: Boolean,
    received: Number,
  },
  { strict: "throw" },
);
receiptSchema.index({ weddingId: 1, sizeBytes: 1, expiresAt: 1 });
receiptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const ExpenseReceipt: Model<InferSchemaType<typeof receiptSchema>> =
  models.ExpenseReceipt ??
  model("ExpenseReceipt", receiptSchema, "expenseReceipts");
