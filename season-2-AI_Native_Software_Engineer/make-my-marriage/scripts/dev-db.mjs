import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";

const dbPath = resolve(".local-mongo");
await mkdir(dbPath, { recursive: true });
const db = await MongoMemoryReplSet.create({
  instanceOpts: [{ dbPath, port: 27187 }],
  replSet: {
    count: 1,
    ip: "127.0.0.1",
    name: "mmm",
    storageEngine: "wiredTiger",
  },
});
console.log("Local development database ready at", db.getUri("mmm_dev"));
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, async () => {
    await db.stop({ doCleanup: false });
    process.exit(0);
  });
