import "server-only";
import { createHash, createHmac } from "node:crypto";
import { isIP } from "node:net";
import { connectDatabase } from "@/server/database/connection";
import { RateLimit } from "./rate-limit-model";
function clientAddress(headers: Headers) {
  // Only trust platform-set IPs. Local development shares one bucket.
  const ip =
    process.env.VERCEL === "1"
      ? headers.get("x-vercel-forwarded-for")?.split(",")[0].trim()
      : null;
  return ip && isIP(ip) ? ip : "local";
}
export async function invitationLimit(headers: Headers) {
  await connectDatabase();
  await RateLimit.init();
  return incrementWindow(
    createHash("sha256")
      .update("invite:ip:" + clientAddress(headers))
      .digest("hex"),
    60,
    60000,
  );
}
export async function authLimit(headers: Headers, loginEmail?: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32)
    throw new Error("Missing session configuration");
  const address = clientAddress(headers);
  await connectDatabase();
  await RateLimit.init();
  const checkLimit = (scope: string, limit: number) =>
    incrementWindow(
      createHmac("sha256", secret).update(scope).digest("hex"),
      limit,
    );

  if (!loginEmail) return checkLimit(`signup:${address}`, 5);

  const ipRetry = await checkLimit(`login:ip:${address}`, 10);
  if (ipRetry > 0) return ipRetry;
  return checkLimit(`login:email:${loginEmail}`, 10);
}
export async function organizerLimit(accountId: string) {
  await connectDatabase();
  await RateLimit.init();
  const key = createHash("sha256")
    .update("organizers:account:" + accountId)
    .digest("hex");
  return incrementWindow(key, 120, 60000);
}
export async function receiptUploadLimit(accountId: string) {
  const key = createHash("sha256")
    .update("receipt:upload:" + accountId)
    .digest("hex");
  return incrementWindow(key, 30, 60000);
}
async function incrementWindow(
  key: string,
  limit: number,
  windowMs = 15 * 60 * 1000,
) {
  const now = Date.now();
  const start = now - (now % windowMs);
  const filter = { key, windowStart: new Date(start) };
  const update = {
    $inc: { count: 1 },
    $setOnInsert: { expiresAt: new Date(start + windowMs + 60000) },
  };

  const increment = (upsert: boolean) =>
    RateLimit.findOneAndUpdate(filter, update, {
      upsert,
      returnDocument: "after",
    }).lean();
  const counter = await increment(true).catch((error) => {
    if (error.code === 11000) return increment(false);
    throw error;
  });
  if (!counter) throw new Error("Counter unavailable");
  return counter.count > limit ? Math.ceil((start + windowMs - now) / 1000) : 0;
}
