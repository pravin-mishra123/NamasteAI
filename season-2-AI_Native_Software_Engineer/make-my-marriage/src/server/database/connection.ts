import "server-only";
import mongoose from "mongoose";

let pending: Promise<typeof mongoose> | undefined;
export async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri || !/^mongodb(\+srv)?:\/\//.test(uri))
    throw new Error("Missing MongoDB configuration");
  if (mongoose.connection.readyState === 1) return;
  pending ??= mongoose
    .connect(uri, {
      dbName: process.env.DB_NAME?.trim() || undefined,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      socketTimeoutMS: 15000,
      maxPoolSize: 10,
      autoIndex: process.env.NODE_ENV !== "production",
      bufferCommands: false,
    })
    .finally(() => {
      pending = undefined;
    });
  await pending;
}
