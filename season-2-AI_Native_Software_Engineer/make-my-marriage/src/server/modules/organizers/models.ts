import "server-only";
import mongoose, { type Model, type InferSchemaType } from "mongoose";
const { Schema, models, model } = mongoose;
const ref = { type: Schema.Types.ObjectId, required: true };
const text = { type: String, required: true };
const date = { type: Date, required: true };
const options = { timestamps: true, strict: "throw" } as const;
const invitation = new Schema(
  {
    weddingId: ref,
    invitedBy: ref,
    name: text,
    email: text,
    role: { ...text, enum: ["ADMIN", "MANAGER"] as const },
    status: {
      ...text,
      enum: ["PENDING", "ACCEPTED", "REVOKED", "EXPIRED"] as const,
      default: "PENDING",
    },
    token: { hash: text, expiresAt: date },
    acceptedBy: Schema.Types.ObjectId,
    acceptedAt: Date,
  },
  options,
);
invitation.index({ "token.hash": 1 }, { unique: true });
invitation.index(
  { weddingId: 1, email: 1 },
  { unique: true, partialFilterExpression: { status: "PENDING" } },
);
invitation.index({ weddingId: 1, status: 1, createdAt: -1 });
const mail = new Schema(
  {
    weddingId: ref,
    organizerInvitationId: ref,
    type: { ...text, default: "ORGANIZER_INVITE" },
    recipient: text,
    payloadEncrypted: String,
    sender: String,
    dedupeKey: { ...text, unique: true },
    tokenHash: text,
    status: {
      ...text,
      enum: ["PENDING", "PROCESSING", "SENT", "FAILED", "CANCELLED"],
      default: "PENDING",
    },
    attempts: { type: Number, required: true, default: 0 },
    nextAttemptAt: date,
    leaseOwner: String,
    leaseUntil: Date,
    providerMessageId: String,
    sentAt: Date,
    firstAttemptAt: Date,
  },
  options,
);
mail.index({ status: 1, nextAttemptAt: 1 });
mail.index({ status: 1, leaseUntil: 1 });
mail.index({ weddingId: 1, createdAt: -1 });
export type Grant = InferSchemaType<typeof invitation>;
export const Invitation: Model<Grant> =
  models.OrganizerInvitation ??
  model("OrganizerInvitation", invitation, "organizerInvitations");
export const InviteMail: Model<InferSchemaType<typeof mail>> =
  models.InviteMail ?? model("InviteMail", mail, "emailJobs");
