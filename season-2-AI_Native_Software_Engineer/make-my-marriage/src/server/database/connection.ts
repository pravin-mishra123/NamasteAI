import "server-only";
import mongoose from "mongoose";

// Share the initial connection across route bundles and development reloads.
// A missed heartbeat can temporarily report disconnected. Let the driver
// recover its pool so models and transaction sessions keep the same client.
const pool = Symbol.for("mmm.database.pool");
type SharedConnection = typeof mongoose.connection & {
  [pool]?: Promise<typeof mongoose>;
};
export async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri || !/^mongodb(\+srv)?:\/\//.test(uri))
    throw new Error("Missing MongoDB configuration");
  const connection = mongoose.connection as SharedConnection;
  connection[pool] ??= mongoose
    .connect(uri, {
      dbName: process.env.DB_NAME?.trim() || undefined,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      socketTimeoutMS: 15000,
      maxPoolSize: 10,
      autoIndex: process.env.NODE_ENV !== "production",
      // Routes can register models while another route opens the pool.
      // Let init() wait for the database instead of caching a failed createCollection.
      bufferCommands: true,
    })
    .then((instance) => {
      connection.once("close", () => {
        delete connection[pool];
      });
      return instance;
    })
    .catch((error) => {
      delete connection[pool];
      throw error;
    });
  await connection[pool];
}
