import "server-only";
import mongoose, { type Model, type InferSchemaType } from "mongoose";
const { Schema, models, model } = mongoose;

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      unique: true,
    },
    passwordHash: { type: String, required: true, select: false },
    weddingId: { type: Schema.Types.ObjectId, default: null },
    role: { type: String, enum: ["ADMIN", "MANAGER"], default: null },
    roleRevision: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["ACTIVE", "DISABLED"],
      default: "ACTIVE",
      required: true,
    },
    credentialVersion: { type: Number, default: 1, required: true },
  },
  { timestamps: true, strict: "throw" },
);
userSchema.index({ weddingId: 1, role: 1 });
userSchema.pre("validate", function () {
  if ((this.weddingId == null) !== (this.role == null))
    this.invalidate("role", "Membership and role must be set together.");
});

const sessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    signupInvitationHash: String,
    credentialVersion: { type: Number, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
    revokedAt: Date,
    revocationReason: { type: String, enum: ["MANAGER_REMOVED"] },
  },
  { timestamps: true, strict: "throw" },
);

export type Account = InferSchemaType<typeof userSchema>;
export const User: Model<Account> =
  process.env.NODE_ENV === "development"
    ? model("User", userSchema, "users", { overwriteModels: true })
    : (models.User ?? model("User", userSchema, "users"));
// Next.js can reload signup while Mongoose still holds an older strict schema.
export const Session: Model<InferSchemaType<typeof sessionSchema>> =
  process.env.NODE_ENV === "development"
    ? model("Session", sessionSchema, "sessions", { overwriteModels: true })
    : (models.Session ?? model("Session", sessionSchema, "sessions"));
