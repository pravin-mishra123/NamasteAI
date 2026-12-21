import { beforeAll, afterAll, expect, test, vi } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { signup } from "@/server/modules/auth/signup";
import { User } from "@/server/modules/auth/models";
import { createWedding } from "@/server/modules/wedding/workspace";
import { Invitation, InviteMail } from "@/server/modules/organizers/models";
import { GET as roster } from "@/app/api/v1/organizers/route";
import { GET, POST } from "@/app/api/v1/organizers/invitations/route";
import { DELETE } from "@/app/api/v1/organizers/invitations/[id]/route";
import { POST as resend } from "@/app/api/v1/organizers/invitations/[id]/resend/route";
import { GET as cron } from "@/app/api/internal/cron/email/route";
vi.mock("server-only", () => ({}));
const afterResponse = vi.hoisted(() => vi.fn());
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: afterResponse,
}));
let token: string | undefined;
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: token }) }),
}));
const origin = "http://localhost:3000",
  url = origin + "/api/v1/organizers/invitations";
let db: MongoMemoryReplSet;
beforeAll(async () => {
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  vi.stubEnv("MONGODB_URI", db.getUri());
  vi.stubEnv("DB_NAME", "test_organizers");
  vi.stubEnv("APP_URL", origin);
  vi.stubEnv("TOKEN_ENCRYPTION_KEY", crypto.randomUUID());
  vi.stubEnv("CRON_SECRET", "cron-test");
  vi.stubEnv("RESEND_API_KEY", "test");
  vi.stubEnv("RESEND_FROM_EMAIL", "test@example.com");
}, 120000);
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
}, 30000);
const sign = async (email: string) =>
  (await signup({
    name: "Organizer",
    email,
    password: "a long test passphrase",
  }))!;
async function admin(email: string) {
  const user = await sign(email);
  token = user.token;
  const wedding = await createWedding(user.account, {
    name: "Wedding",
    brideName: "A",
    groomName: "B",
    weddingDate: "2028-11-14",
    location: { city: "Jaipur" },
    timezone: "Asia/Kolkata",
  });
  return { token, id: wedding!.id };
}
const create = (email: string, extra = {}, source = origin) =>
  POST(
    new Request(url, {
      method: "POST",
      headers: { origin: source, "content-type": "application/json" },
      body: JSON.stringify({ name: "Vikram", email, ...extra }),
    }),
  );
function action(id: string, key = "key", remove = false) {
  const req = new Request(url + "/" + id, {
    method: remove ? "DELETE" : "POST",
    headers: { origin, "Idempotency-Key": key },
  });
  const ctx = { params: Promise.resolve({ id }) };
  return remove ? DELETE(req, ctx) : resend(req, ctx);
}
const drain = () =>
  cron(new Request(origin, { headers: { authorization: "Bearer cron-test" } }));
test("Admin invitation lifecycle, duplicate handling, tenant and Manager authorization", async () => {
  expect((await create("anon@example.com")).status).toBe(401);
  const owner = await admin("owner@example.com");
  expect((await create("invalid")).status).toBe(400);
  expect((await create("other@example.com", { role: "ADMIN" })).status).toBe(
    400,
  );
  expect(
    (await create("other@example.com", {}, "https://example.com")).status,
  ).toBe(403);
  expect((await create("OWNER@example.com")).status).toBe(409);
  const responses = await Promise.all([
    create(" Person@example.com "),
    create("person@example.com"),
  ]);
  expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
  const { data } = await responses.find((r) => r.status === 201)!.json();
  expect(data).toMatchObject({
    email: "person@example.com",
    role: "MANAGER",
    status: "PENDING",
  });
  expect(data).not.toHaveProperty("token");
  expect(afterResponse).toHaveBeenCalledTimes(1);
  const actor = await sign("manager@example.com");
  await User.updateOne(
    { _id: actor.account.id },
    { weddingId: owner.id, role: "MANAGER" },
  );
  token = actor.token;
  expect((await (await roster(new Request(url))).json()).data).toHaveLength(2);
  expect((await GET(new Request(url))).status).toBe(403);
  expect((await create("more@example.com")).status).toBe(403);
  expect((await action(data.id)).status).toBe(403);
  expect((await action(data.id, "", true)).status).toBe(403);
  await admin("other@example.com");
  expect((await action(data.id)).status).toBe(404);
  expect((await action(data.id, "", true)).status).toBe(404);
  token = owner.token;
  expect((await action(data.id, "")).status).toBe(400);
  const before = await Invitation.findById(data.id).lean();
  const [first, retry] = await Promise.all([action(data.id), action(data.id)]);
  expect(first.status).toBe(202);
  expect(await retry.json()).toEqual(await first.json());
  expect((await Invitation.findById(data.id).lean())!.token!.hash).not.toBe(
    before!.token!.hash,
  );
  expect(await InviteMail.countDocuments({ status: "PENDING" })).toBe(1);
  expect((await action(data.id, "", true)).status).toBe(204);
  const delivery = vi.fn();
  vi.stubGlobal("fetch", delivery);
  for (const [run] of afterResponse.mock.calls) await run();
  expect(delivery).not.toHaveBeenCalled();
  expect((await action(data.id, "fresh")).status).toBe(409);
  expect(await InviteMail.countDocuments({ status: "PENDING" })).toBe(0);
}, 30000);
test("provider throttling delays only the requested email and permanent errors stop retries", async () => {
  const owner = await admin("limits@example.com");
  const provider = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { "Retry-After": "300" } }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 422 }));
  vi.stubGlobal("fetch", provider);
  for (const email of ["later@example.com", "invalid@example.com"]) {
    expect((await create(email)).status).toBe(201);
    await afterResponse.mock.calls.at(-1)![0]();
  }
  const later = await InviteMail.findOne({
    weddingId: owner.id,
    recipient: "later@example.com",
  });
  expect(later?.nextAttemptAt.getTime()).toBeGreaterThan(Date.now() + 240000);
  expect(
    await InviteMail.countDocuments({
      weddingId: owner.id,
      status: "FAILED",
      payloadEncrypted: { $exists: false },
    }),
  ).toBe(1);
  expect(provider).toHaveBeenCalledTimes(2);
}, 30000);
test("expired invitations can be replaced and queued delivery retries safely", async () => {
  const owner = await admin("expiry@example.com");
  const { data } = await (await create("family@example.com")).json();
  await Invitation.updateOne(
    { _id: data.id },
    { "token.expiresAt": new Date(0) },
  );
  expect((await (await GET(new Request(url))).json()).data[0].status).toBe(
    "EXPIRED",
  );
  expect((await action(data.id)).status).toBe(409);
  expect((await create("family@example.com")).status).toBe(201);
  // Simulate an unavailable worker for longer than the provider retry window.
  await InviteMail.collection.updateMany(
    { recipient: "family@example.com" },
    { $set: { createdAt: new Date(Date.now() - 86400000) } },
  );
  const started = Date.now();
  const provider = vi
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(Response.json({ id: "provider-id" }));
  vi.stubGlobal("fetch", provider);
  expect((await cron(new Request(origin))).status).toBe(401);
  await afterResponse.mock.calls.at(-1)![0]();
  const claimed = await InviteMail.findOne({
    weddingId: owner.id,
    attempts: 1,
  }).lean();
  expect(claimed?.firstAttemptAt?.getTime()).toBeGreaterThanOrEqual(started);
  vi.stubEnv("RESEND_FROM_EMAIL", "changed@example.com");
  expect(provider).toHaveBeenCalledTimes(1);
  expect(
    await InviteMail.countDocuments({
      weddingId: owner.id,
      status: "PENDING",
      attempts: 1,
    }),
  ).toBe(1);
  await InviteMail.updateOne(
    { weddingId: owner.id, status: "PENDING", attempts: 1 },
    { nextAttemptAt: new Date(0) },
  );
  await drain();
  expect(provider).toHaveBeenCalledTimes(2);
  expect(
    await InviteMail.countDocuments({
      weddingId: owner.id,
      status: "CANCELLED",
    }),
  ).toBe(1);
  const first = provider.mock.calls[0][1],
    second = provider.mock.calls[1][1];
  expect(JSON.parse(first.body).from).toBe("test@example.com");
  expect((await InviteMail.findById(claimed!._id))?.firstAttemptAt).toEqual(
    claimed?.firstAttemptAt,
  );
  expect(first.body).toBe(second.body);
  expect(first.headers["Idempotency-Key"]).toBe(
    second.headers["Idempotency-Key"],
  );
  expect(
    await InviteMail.countDocuments({
      weddingId: owner.id,
      status: "SENT",
      payloadEncrypted: { $exists: false },
    }),
  ).toBe(1);
}, 30000);

test("an expired first-attempt window stops delivery even after lease recovery", async () => {
  const owner = await admin("cutoff@example.com");
  expect((await create("old@example.com")).status).toBe(201);
  await InviteMail.updateOne(
    { weddingId: owner.id },
    {
      $set: {
        attempts: 1,
        firstAttemptAt: new Date(Date.now() - 24 * 3600000),
        sender: "test@example.com",
        status: "PROCESSING",
        leaseUntil: new Date(0),
      },
    },
  );
  const provider = vi.fn();
  vi.stubGlobal("fetch", provider);
  await afterResponse.mock.calls.at(-1)![0]();
  expect(provider).not.toHaveBeenCalled();
  expect(
    await InviteMail.countDocuments({ weddingId: owner.id, status: "FAILED" }),
  ).toBe(1);
});

test("organizer requests share a per-account minute window across reads and writes", async () => {
  const owner = await admin("bucket@example.com");
  const other = await admin("independent@example.com");
  token = owner.token;
  const start = Math.floor(Date.now() / 60000) * 60000 + 10000;
  const clock = vi.spyOn(Date, "now").mockReturnValue(start);
  try {
    const { data } = await (await create("limit@example.com")).json();
    for (let i = 1; i < 120; i++) {
      const response = await (i % 2
        ? roster(new Request(url))
        : GET(new Request(url)));
      expect(response.status).toBe(200);
    }
    for (const response of [
      await action(data.id, "", true),
      await roster(new Request(url)),
      await GET(new Request(url)),
      await action(data.id),
      await create("blocked@example.com"),
    ]) {
      expect(response.status).toBe(429);
      expect(response.headers.get("Retry-After")).toBe("50");
    }
    token = other.token;
    expect((await roster(new Request(url))).status).toBe(200);
    token = owner.token;
    clock.mockReturnValue(start + 60000);
    expect((await action(data.id, "", true)).status).toBe(204);
  } finally {
    clock.mockRestore();
  }
}, 30000);
