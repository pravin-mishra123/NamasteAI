import { beforeAll, afterAll, afterEach, expect, test, vi } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { signup } from "@/server/modules/auth/signup";
import { login } from "@/server/modules/auth/login";
import {
  findAccount,
  digest,
  cookieName,
  newSession,
} from "@/server/auth/session";
import { POST as preview } from "@/app/api/v1/public/organizer-invitations/preview/route";
import { POST as accept } from "@/app/api/v1/organizers/accept/route";
import { User, Session } from "@/server/modules/auth/models";
import {
  DELETE as removeManager,
  PATCH as changeRole,
} from "@/app/api/v1/organizers/[id]/route";
import { GET as me } from "@/app/api/v1/auth/me/route";
import { GET as wedding } from "@/app/api/v1/wedding/route";
import { GET as events } from "@/app/api/v1/events/route";
import { POST as uploadCover } from "@/app/api/v1/events/covers/route";
import { membershipTag } from "@/lib/contracts/organizers";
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
afterEach(async () => {
  token = undefined;
  afterResponse.mockClear();
  // Each test drains the full queue in this disposable replica set.
  if (mongoose.connection.readyState === 1) await InviteMail.deleteMany({});
});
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

async function issue(email: string) {
  const { data } = await (await create(email)).json();
  const link = newSession().token;
  await Invitation.updateOne(
    { _id: data.id },
    { $set: { "token.hash": digest(link) } },
  );
  return { link, id: data.id };
}
function requestJoin(
  link: string,
  submit = false,
  freshPassword?: string,
  source = origin,
  sessionTag?: string,
) {
  return (submit ? accept : preview)(
    new Request(origin, {
      method: "POST",
      headers: { origin: source, "content-type": "application/json" },
      body: JSON.stringify({ token: link, freshPassword, sessionTag }),
    }),
  );
}
test("invited signup confirms explicitly and concurrent requests consume the invitation once", async () => {
  const owner = await admin("join-admin@example.com");
  const email = "join-new@example.com";
  const { link, id } = await issue(email);
  const foreignJob = await InviteMail.create({
    weddingId: new mongoose.Types.ObjectId(),
    organizerInvitationId: id,
    recipient: email,
    dedupeKey: crypto.randomUUID(),
    tokenHash: digest(link),
    payloadEncrypted: "foreign payload",
    nextAttemptAt: new Date(),
  });
  token = undefined;
  expect((await requestJoin(link, true)).status).toBe(401);
  expect(
    (await requestJoin(link, false, undefined, "https://example.org")).status,
  ).toBe(403);
  expect((await (await requestJoin(link)).json()).data).toEqual({
    weddingName: "Wedding",
    role: "MANAGER",
  });
  const invited = (await signup({
    email,
    name: "Vikram",
    password: "a fresh long passphrase",
    invitationToken: link,
  }))!;
  token = invited.token;
  expect((await (await requestJoin(link)).json()).data.step).toBe("confirm");
  expect((await findAccount(token))?.weddingId).toBeNull();
  const results = await Promise.all([
    requestJoin(link, true),
    requestJoin(link, true),
  ]);
  expect(results.filter((r) => r.ok)).toHaveLength(1);
  const response = results.find((r) => r.ok)!;
  expect((await response.json()).data).toMatchObject({
    weddingId: owner.id,
    role: "MANAGER",
  });
  expect((await Invitation.findById(id))?.status).toBe("ACCEPTED");
  expect(
    await InviteMail.findOne({
      weddingId: owner.id,
      organizerInvitationId: id,
    }).lean(),
  ).toMatchObject({ status: "CANCELLED" });
  expect(await InviteMail.findById(foreignJob._id).lean()).toMatchObject({
    status: "PENDING",
    payloadEncrypted: "foreign payload",
  });
  expect(await findAccount(token)).toBeNull();
  token = response.cookies.get(cookieName)?.value;
  expect((await (await requestJoin(link)).json()).data.step).toBe("accepted");
  expect((await requestJoin(link, true)).status).toBe(409);
  expect((await roster(new Request(url))).status).toBe(200);
  token = owner.token;
  expect((await requestJoin(link)).status).toBe(404);
});
test("existing accounts must bind fresh credentials and lose every previous session", async () => {
  await admin("bind-admin@example.com");
  const email = "bound@example.com";
  const { link } = await issue(email);
  const previous = await sign(email);
  token = previous.token;
  const originalTag = (await (await requestJoin(link)).json()).data.sessionTag;
  expect(originalTag).toMatch(/^[a-f0-9]{64}$/);
  expect((await (await requestJoin(link)).json()).data.sessionTag).toBe(
    originalTag,
  );
  const password = "a long test passphrase";
  const second = (await login({ email, password }))!;
  token = second.token;
  const { data } = await (await requestJoin(link)).json();
  expect(data.step).toBe("secure");
  expect(data.sessionTag).not.toBe(originalTag);
  for (const invalid of [undefined, "short", password])
    expect((await requestJoin(link, true, invalid)).status).toBe(400);
  const fresh = "A different passphrase for this test";
  expect(
    (await requestJoin(link, true, fresh, origin, originalTag)).status,
  ).toBe(409);
  const result = await requestJoin(link, true, fresh, origin, data.sessionTag);
  expect(result.status).toBe(200);
  expect(await findAccount(previous.token)).toBeNull();
  expect(await findAccount(second.token)).toBeNull();
  expect(await login({ email, password })).toBeNull();
  expect((await login({ email, password: fresh }))?.account.role).toBe(
    "MANAGER",
  );
}, 30000);
test("wrong account, existing membership, rotated, expired and revoked links cannot join", async () => {
  const owner = await admin("links-admin@example.com");
  const email = "links@example.com";
  const { link, id } = await issue(email);
  expect((await requestJoin(link, true)).status).toBe(403);
  const other = await admin(email);
  expect((await requestJoin(link, true)).status).toBe(409);
  expect((await findAccount(token))?.weddingId).toBe(other.id);
  token = owner.token;
  expect((await action(id)).status).toBe(202);
  expect((await requestJoin(link)).status).toBe(404);
  const revoked = await issue("revoked-invite@example.com");
  await action(revoked.id, "", true);
  expect((await requestJoin(revoked.link, true)).status).toBe(410);
  const expired = await issue("expired-invite@example.com");
  await Invitation.updateOne(
    { _id: expired.id },
    { $set: { "token.expiresAt": new Date(0) } },
  );
  expect((await requestJoin(expired.link, true)).status).toBe(410);
});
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

function roleRequest(
  id: string,
  role: string,
  tag = membershipTag(null),
  source = origin,
) {
  return changeRole(
    new Request(origin + "/api/v1/organizers/" + id, {
      method: "PATCH",
      headers: {
        origin: source,
        "Content-Type": "application/json",
        ...(tag ? { "If-Match": tag } : {}),
      },
      body: JSON.stringify({ role }),
    }),
    { params: Promise.resolve({ id }) },
  );
}
test("only a creator can change an active role in their wedding", async () => {
  const user = await sign("protected-manager@example.com");
  const id = user.account.id;
  expect((await roleRequest(id, "ADMIN")).status).toBe(401);
  const creator = await admin("role-owner@example.com");
  await User.updateOne(
    { _id: id },
    { $set: { weddingId: creator.id, role: "MANAGER" } },
  );
  expect(
    (await roleRequest((await findAccount(token))!.id, "MANAGER")).status,
  ).toBe(403);
  expect(
    (await roleRequest(id, "ADMIN", "", "https://wrong.example")).status,
  ).toBe(403);
  expect((await roleRequest(id, "ADMIN", "")).status).toBe(428);
  expect((await roleRequest(id, "OWNER")).status).toBe(400);
  expect((await roleRequest(id, "ADMIN", membershipTag("stale"))).status).toBe(
    412,
  );
  token = user.token;
  expect((await roleRequest(id, "ADMIN")).status).toBe(403);
  await admin("role-foreign@example.com");
  expect((await roleRequest(id, "ADMIN")).status).toBe(404);
  expect((await findAccount(user.token))?.role).toBe("MANAGER");
}, 30000);

test("only active Co-Admins occupy the slot and reactivation respects replacement", async () => {
  const owner = await admin("slot-owner@example.com");
  const original = await sign("slot-original@example.com");
  const replacement = await sign("slot-replacement@example.com");
  const first = original.account.id;
  const second = replacement.account.id;
  await User.updateMany(
    { _id: { $in: [first, second] } },
    { $set: { weddingId: owner.id, role: "MANAGER" } },
  );
  const setStatus = (status: "ACTIVE" | "DISABLED") =>
    User.updateOne({ _id: first, weddingId: owner.id }, { $set: { status } });
  expect((await roleRequest(first, "ADMIN")).status).toBe(204);
  await setStatus("DISABLED");
  await setStatus("ACTIVE");
  expect((await roleRequest(second, "ADMIN")).status).toBe(409);
  await setStatus("DISABLED");
  expect((await roleRequest(second, "ADMIN")).status).toBe(204);
  expect(await User.findById(first).lean()).toMatchObject({
    status: "DISABLED",
    role: "MANAGER",
    roleRevision: 2,
  });
  await setStatus("ACTIVE");
  expect((await findAccount(original.token))?.role).toBe("MANAGER");
  expect((await findAccount(replacement.token))?.role).toBe("ADMIN");
  expect((await roleRequest(first, "ADMIN")).status).toBe(412);
}, 30000);

test("concurrent promotions grant one Co-Admin, demotion preserves sessions and rejects stale actions", async () => {
  const owner = await admin("race-owner@example.com");
  const managers = await Promise.all(
    ["a", "b"].map((name) => sign("role-race-" + name + "@example.com")),
  );
  const ids = managers.map((m) => m.account.id);
  await User.updateMany(
    { _id: { $in: ids } },
    { $set: { weddingId: owner.id, role: "MANAGER" } },
  );
  const results = await Promise.all(ids.map((id) => roleRequest(id, "ADMIN")));
  expect(results.map((r) => r.status).sort()).toEqual([204, 409]);
  const winner = results.findIndex((r) => r.ok),
    id = ids[winner],
    other = ids[1 - winner];
  const managerToken = managers[winner].token;
  token = managerToken;
  expect((await findAccount(token))?.role).toBe("ADMIN");
  expect((await roleRequest(other, "ADMIN")).status).toBe(403);
  expect((await create("coadmin-invite@example.com")).status).toBe(201);
  token = owner.token;
  expect((await remove(id, membershipTag(null, 1))).status).toBe(404);
  expect((await roleRequest(id, "MANAGER")).status).toBe(412);
  expect(
    (await roleRequest(id, "MANAGER", membershipTag(null, 1))).status,
  ).toBe(204);
  expect((await roleRequest(id, "ADMIN")).status).toBe(412);
  expect((await remove(id, membershipTag(null))).status).toBe(412);
  expect((await roleRequest(other, "ADMIN")).status).toBe(204);
  token = managerToken;
  expect(await findAccount(token)).toMatchObject({
    role: "MANAGER",
    weddingId: owner.id,
  });
  expect((await create("no-more@example.com")).status).toBe(403);
  expect((await wedding()).status).toBe(200);
}, 30000);

function remove(id: string, tag?: string, source = origin) {
  return removeManager(
    new Request(origin + "/api/v1/organizers/" + id, {
      method: "DELETE",
      headers: { origin: source, ...(tag ? { "If-Match": tag } : {}) },
    }),
    { params: Promise.resolve({ id }) },
  );
}

test("only same-wedding Admins can remove active Managers", async () => {
  const owner = await admin("remove-owner@example.com");
  const other = await admin("remove-other@example.com");
  const manager = await sign("remove-target@example.com");
  const id = manager.account.id;
  await User.updateOne(
    { _id: id },
    { $set: { weddingId: owner.id, role: "MANAGER" } },
  );
  const legacy = membershipTag(null);
  expect((await remove(id, legacy)).status).toBe(404);
  token = undefined;
  expect((await remove(id)).status).toBe(401);
  token = manager.token;
  expect((await remove(id)).status).toBe(403);
  token = owner.token;
  expect((await remove((await findAccount(token))!.id, legacy)).status).toBe(
    403,
  );
  expect((await remove("invalid")).status).toBe(404);
  expect((await remove(id, undefined, "https://example.org")).status).toBe(403);
  expect((await remove(id, membershipTag("older"))).status).toBe(412);
  expect((await findAccount(manager.token))?.weddingId).toBe(owner.id);
  await User.updateOne({ _id: id }, { $set: { role: "ADMIN" } });
  expect((await remove(id, legacy)).status).toBe(404);
  expect((await findAccount(other.token))?.role).toBe("ADMIN");
}, 30000);

test("removal requires the current membership tag after a Manager rejoins", async () => {
  const owner = await admin("rejoin-owner@example.com");
  const email = "rejoining@example.com";
  const manager = await sign(email);
  const id = manager.account.id;
  await User.updateOne(
    { _id: id },
    { $set: { weddingId: owner.id, role: "MANAGER" } },
  );
  const previous = membershipTag(null);
  expect((await remove(id, previous)).status).toBe(204);
  const { link } = await issue(email);
  token = (await login({ email, password: "a long test passphrase" }))!.token;
  const joined = await requestJoin(link, true, "new password for rejoining");
  expect(joined.status).toBe(200);
  token = owner.token;
  const missing = await remove(id);
  expect(missing.status).toBe(428);
  expect((await missing.json()).error.code).toBe("PRECONDITION_REQUIRED");
  expect((await remove(id, "   ")).status).toBe(428);
  expect((await remove(id, previous)).status).toBe(412);
  expect(
    (await findAccount(joined.cookies.get(cookieName)!.value))?.weddingId,
  ).toBe(owner.id);
  const { data } = await (await roster(new Request(url))).json();
  const current = data.find((member: { id: string }) => member.id === id);
  expect((await remove(id, membershipTag(current.joinedAt))).status).toBe(204);
}, 30000);

test("removal revokes every session, preserves history and unassigns only this wedding's records", async () => {
  const email = "team-member@example.com",
    password = "a long signup password";
  const owner = await admin("team-admin@example.com");
  const { link, id: inviteId } = await issue(email);
  const user = (await signup({
    name: "Manager",
    email,
    password,
    invitationToken: link,
  }))!;
  token = user.token;
  const accepted = await requestJoin(link, true);
  const first = accepted.cookies.get(cookieName)!.value;
  const second = (await login({ email, password }))!;
  const id = user.account.id,
    uid = new mongoose.Types.ObjectId(id),
    weddingId = new mongoose.Types.ObjectId(owner.id);
  const tasks = mongoose.connection.collection("tasks"),
    records = mongoose.connection.collection("events");
  const task = await tasks.insertOne({
    weddingId,
    assigneeId: uid,
    title: "Keep",
  });
  const outside = await tasks.insertOne({
    weddingId: new mongoose.Types.ObjectId(),
    assigneeId: uid,
  });
  const event = await records.insertOne({
    weddingId,
    coordinatorId: uid,
    createdBy: { userId: uid },
    name: "Keep",
  });
  token = owner.token;
  const tag = membershipTag(
    (await Invitation.findById(inviteId))!.acceptedAt!.toISOString(),
  );
  const attempts = await Promise.all([remove(id, tag), remove(id, tag)]);
  expect(attempts.map((r) => r.status).sort()).toEqual([204, 404]);
  expect(await tasks.findOne({ _id: task.insertedId })).toMatchObject({
    title: "Keep",
  });
  expect(await tasks.findOne({ _id: task.insertedId })).not.toHaveProperty(
    "assigneeId",
  );
  expect(await tasks.findOne({ _id: outside.insertedId })).toMatchObject({
    assigneeId: uid,
  });
  const kept = await records.findOne({ _id: event.insertedId });
  expect(kept).toMatchObject({ name: "Keep", createdBy: { userId: uid } });
  expect(kept).not.toHaveProperty("coordinatorId");
  expect(kept?.__v).toBe(1);
  expect((await Invitation.findById(inviteId))?.status).toBe("ACCEPTED");
  expect((await (await roster(new Request(url))).json()).data).toHaveLength(1);
  expect((await create(email)).status).toBe(201);
  for (token of [first, second.token]) {
    expect(await findAccount(token)).toBeNull();
    expect((await (await me()).json()).error.code).toBe("ACCESS_REVOKED");
    expect((await wedding()).status).toBe(401);
    expect((await events(new Request(origin + "/api/v1/events"))).status).toBe(
      401,
    );
    expect((await roster(new Request(url))).status).toBe(401);
  }
  const fresh = (await login({ email, password }))!;
  expect(fresh.account).toMatchObject({ role: null, weddingId: null });
  token = fresh.token;
  expect((await requestJoin(link)).status).toBe(404);
  expect((await wedding()).status).toBe(403);
  await Session.updateOne(
    { tokenHash: digest(token) },
    { $set: { expiresAt: new Date(0) } },
  );
  expect((await (await me()).json()).error.code).toBe("SESSION_EXPIRED");
}, 30000);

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
    const upload = new Request(origin + "/api/v1/events/covers", {
      method: "POST",
      headers: { origin, "Content-Type": "image/png" },
      body: "must not be read",
    });
    for (const response of [
      await uploadCover(upload),
      await action(data.id, "", true),
      await roster(new Request(url)),
      await GET(new Request(url)),
      await action(data.id),
      await create("blocked@example.com"),
      await remove(new mongoose.Types.ObjectId().toString()),
    ]) {
      expect(response.status).toBe(429);
      expect(response.headers.get("Retry-After")).toBe("50");
    }
    expect(upload.bodyUsed).toBe(false);
    token = other.token;
    expect((await roster(new Request(url))).status).toBe(200);
    token = owner.token;
    clock.mockReturnValue(start + 60000);
    expect((await action(data.id, "", true)).status).toBe(204);
  } finally {
    clock.mockRestore();
  }
}, 30000);
