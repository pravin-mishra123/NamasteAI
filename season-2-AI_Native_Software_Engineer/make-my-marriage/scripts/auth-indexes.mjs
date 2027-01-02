import mongoose from "mongoose";
import {
  Invitation,
  InviteMail,
} from "../src/server/modules/organizers/models.ts";
import { WeddingEvent } from "../src/server/modules/events/model.ts";
import {
  Expense,
  ExpenseReceipt,
} from "../src/server/modules/expenses/model.ts";
import { Task, StarterReceipt } from "../src/server/modules/tasks/model.ts";
import {
  Wedding,
  Website,
  Category,
} from "../src/server/modules/wedding/models.ts";
import { User, Session } from "../src/server/modules/auth/models.ts";
import { RateLimit } from "../src/server/security/rate-limit-model.ts";

if (!process.env.MONGODB_URI)
  throw new Error("Set MONGODB_URI for the target database.");
try {
  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: process.env.DB_NAME?.trim() || undefined,
    autoIndex: false,
    serverSelectionTimeoutMS: 5000,
  });
  for (const model of [
    User,
    Session,
    RateLimit,
    Wedding,
    Website,
    Category,
    WeddingEvent,
    Expense,
    ExpenseReceipt,
    Task,
    StarterReceipt,
    Invitation,
    InviteMail,
  ]) {
    await model.createIndexes();
    console.log("Indexes ready for", model.collection.name);
  }
} finally {
  await mongoose.disconnect();
}
