import "server-only";
import mongoose, { type Model, type InferSchemaType } from "mongoose";
const { Schema, models, model } = mongoose;
const options = { timestamps: true, strict: "throw" } as const;
const required = { type: String, required: true };
const enabled = { type: Boolean, default: true };
const counter = { type: Number, default: 0 };
const weddingId = { type: Schema.Types.ObjectId, required: true };

const wedding = new Schema(
  {
    name: required,
    brideName: required,
    groomName: required,
    weddingDate: required,
    eventSequence: Number,
    taskSequence: Number,
    expenseSequence: Number,
    invitationSequence: Number,
    timezone: required,
    creatorId: { type: Schema.Types.ObjectId, required: true, index: true },
    location: {
      city: required,
      state: String,
      country: String,
      venueName: String,
    },
    description: String,
    status: {
      type: String,
      enum: ["ACTIVE", "DELETING"],
      default: "ACTIVE",
      index: true,
    },
    settings: {
      guestUploadsEnabled: enabled,
      downloadsEnabled: enabled,
      emailRemindersEnabled: enabled,
      locale: { type: String, default: "en" },
    },
    storage: {
      quotaBytes: { type: Number, default: 20_000_000_000 },
      usedBytes: counter,
      reservedBytes: counter,
      receiptReservedBytes: counter,
      receiptUsedBytes: counter,
      nextReceiptExpiry: Date,
      photoCount: counter,
      reservedPhotoCount: counter,
      photoLimit: { type: Number, default: 5000 },
    },
    schemaVersion: { type: Number, default: 1 },
  },
  options,
);
wedding.index({ "storage.nextReceiptExpiry": 1 });
const website = new Schema(
  {
    weddingId: { ...weddingId, unique: true },
    slug: { ...required, unique: true },
    theme: { type: String, default: "ROYAL_INDIAN" },
    eventIds: [Schema.Types.ObjectId],
    sections: {
      events: enabled,
      contact: enabled,
      gallery: enabled,
      streams: enabled,
      countdown: enabled,
    },
    visibility: { type: String, default: "UNLISTED" },
    status: { type: String, default: "DRAFT" },
    locale: { type: String, default: "en" },
  },
  options,
);
const category = new Schema(
  {
    weddingId,
    kind: { ...required, enum: ["TASK", "EXPENSE", "VENDOR"] },
    name: required,
    normalizedName: required,
    archived: { type: Boolean, default: false },
    isDefault: { type: Boolean, default: false },
  },
  options,
);
category.index({ weddingId: 1, kind: 1, normalizedName: 1 }, { unique: true });
category.index({ weddingId: 1, kind: 1, archived: 1 });
// Next.js can reload this module while Mongoose still holds the previous schema.
export const Wedding: Model<InferSchemaType<typeof wedding>> =
  process.env.NODE_ENV === "development"
    ? model("Wedding", wedding, "weddings", { overwriteModels: true })
    : (models.Wedding ?? model("Wedding", wedding, "weddings"));
export const Website: Model<InferSchemaType<typeof website>> =
  models.Website ?? model("Website", website, "websites");
export const Category: Model<InferSchemaType<typeof category>> =
  models.Category ?? model("Category", category, "categories");
