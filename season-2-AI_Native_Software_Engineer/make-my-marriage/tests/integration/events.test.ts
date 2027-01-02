import {
  GET as receiptFile,
  POST as uploadReceipt,
} from "@/app/api/v1/expenses/receipts/route";
import { ExpenseReceipt } from "@/server/modules/expenses/model";
import { GET as report } from "@/app/api/v1/expenses/summary/route";
import { expenseSummary } from "@/server/modules/expenses/summary";
import {
  GET as listCategories,
  POST as addCategory,
} from "@/app/api/v1/categories/route";
import {
  GET as getCategory,
  PATCH as renameCategory,
  DELETE as archiveCategory,
} from "@/app/api/v1/categories/[id]/route";
import {
  GET as taskDetail,
  PATCH as patchTask,
  DELETE as deleteTask,
} from "@/app/api/v1/tasks/[id]/route";
import {
  GET as readEvent,
  PATCH,
  DELETE,
} from "@/app/api/v1/events/[id]/route";
import { eventTag } from "@/lib/contracts/events";
import { beforeAll, afterAll, expect, test, vi } from "vitest";
import mongoose from "mongoose";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { GET, POST } from "@/app/api/v1/events/route";
import { GET as tasks, POST as createTask } from "@/app/api/v1/tasks/route";
import {
  taskCategories,
  listTasks,
  deadline,
  isOverdue,
} from "@/server/modules/tasks/service";
import { Task } from "@/server/modules/tasks/model";
import {
  GET as expenses,
  POST as saveExpense,
} from "@/app/api/v1/expenses/route";
import {
  expenseCategories,
  expenseOptions,
} from "@/server/modules/expenses/service";
import { Expense } from "@/server/modules/expenses/model";
import {
  GET as readExpense,
  PATCH as patchExpense,
  DELETE as deleteExpense,
} from "@/app/api/v1/expenses/[id]/route";
import { changeExpense } from "@/server/modules/expenses/service";
import { releaseExpiredReceipts } from "@/server/modules/expenses/receipt-quota";
import { receiptChunkSize, receiptLimit } from "@/lib/contracts/expenses";
import { Category, Wedding } from "@/server/modules/wedding/models";
import { POST as importChecklist } from "@/app/api/v1/tasks/starter/route";
import { importedIds } from "@/server/modules/tasks/starter";
import { taskSummary } from "@/server/modules/tasks/service";
import { clock } from "@/server/modules/events/schedule";
import { starterIds } from "@/lib/contracts/starter";
import {
  POST as upload,
  GET as preview,
} from "@/app/api/v1/events/covers/route";
import sharp from "sharp";
import { signup } from "@/server/modules/auth/signup";
import { User } from "@/server/modules/auth/models";
import { coordinatorDirectory } from "@/server/modules/organizers/team";
import {
  createWedding,
  editWedding,
  currentWedding,
} from "@/server/modules/wedding/workspace";
import { calendarMonth } from "@/server/modules/events/calendar";
import { eventQuery } from "@/lib/contracts/events";
import { findAccount } from "@/server/auth/session";
import { weddingTag } from "@/lib/contracts/wedding";
import { countEvents } from "@/server/modules/events/schedule";
import { WeddingEvent } from "@/server/modules/events/model";
vi.mock("server-only", () => ({}));
let token: string | undefined;
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: token }) }),
}));
const origin = "http://localhost:3000";
let db: MongoMemoryReplSet;
beforeAll(async () => {
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  vi.stubEnv("MONGODB_URI", db.getUri());
  vi.stubEnv("DB_NAME", "test_events");
  vi.stubEnv("APP_URL", origin);
}, 120000);
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
  vi.unstubAllEnvs();
}, 30000);
const url = origin + "/api/v1/events";
const list = (query = "") => GET(new Request(url + query));
const input = {
  name: "Sangeet",
  location: { venueName: "Garden", city: "Jaipur" },
  startsAt: "2028-11-12T14:00:00Z",
};
let tag = "";
function add(
  extra = {},
  source = origin,
  key: string = crypto.randomUUID(),
  revision = tag,
) {
  return POST(
    new Request(url, {
      method: "POST",
      headers: {
        origin: source,
        "Content-Type": "application/json",
        "Idempotency-Key": key,
        "If-Match": revision,
      },
      body: JSON.stringify({ ...input, ...extra }),
    }),
  );
}
async function organizer(email: string) {
  const user = (await signup({
    name: "Organizer",
    email,
    password: "a long test password",
  }))!;
  token = user.token;
  expect((await add()).status).toBe(403);
  const wedding = await createWedding(user.account, {
    name: "Wedding",
    brideName: "A",
    groomName: "B",
    weddingDate: "2028-11-14",
    location: { city: "Jaipur" },
    timezone: "Asia/Kolkata",
  });
  tag = weddingTag(wedding!);
  return { token, id: wedding!.id };
}
test("sessions, origin, wedding isolation, validation, stable pagination and draft events", async () => {
  expect((await list()).status).toBe(401);
  expect((await add()).status).toBe(401);
  const first = await organizer("events1@example.com");
  expect((await add({}, "https://other.example")).status).toBe(403);
  for (const extra of [
    { published: true },
    { weddingId: first.id },
    { status: "COMPLETED" },
    { endsAt: input.startsAt },
    { createdBy: {} },
    { location: { city: "Delhi" } },
  ])
    expect((await add(extra)).status).toBe(400);
  expect((await list("?limit=101")).status).toBe(400);
  const response = await add();
  expect(response.status).toBe(201);
  const { data } = await response.json();
  expect(data).toMatchObject({
    published: false,
    status: "UPCOMING",
    name: input.name,
  });
  expect(data).not.toHaveProperty("weddingId");
  expect(data).not.toHaveProperty("createdBy");
  expect((await WeddingEvent.findById(data.id))?.createdBy?.displayName).toBe(
    "Organizer",
  );
  await add({ name: "Haldi", startsAt: "2028-11-12T04:30:00Z" });
  await add({ name: "Dinner" });
  expect(await countEvents(first.id)).toBe(3);
  const page = await (await list("?limit=2")).json();
  expect(page.pagination).toEqual({
    page: 1,
    limit: 2,
    total: 3,
    totalPages: 2,
  });
  expect(page.data[0].name).toBe("Haldi");
  expect(page.data[1].id).toBe(data.id);
  expect((await (await list("?limit=2&page=2")).json()).data[0].name).toBe(
    "Dinner",
  );
  await organizer("events2@example.com");
  expect((await (await list()).json()).data).toEqual([]);
  expect((await add({ weddingId: first.id })).status).toBe(400);
  expect(await countEvents(first.id)).toBe(3);
}, 30000);

test("calendar isolates weddings and reads the entire local month, including leap day", async () => {
  const owner = await organizer("calendar@example.com");
  const wedding = (await currentWedding((await findAccount(owner.token))!))!;
  const date = "2028-02-14";
  const read = (query = {}) =>
    calendarMonth(wedding, date, eventQuery.parse(query));
  expect((await read()).hasEvents).toBe(false);
  await add({ name: "January", startsAt: "2028-01-31T18:29:59.999Z" });
  await add({ name: "First", startsAt: "2028-01-31T18:30:00Z" });
  await add({ name: "Last", startsAt: "2028-02-29T18:29:59.999Z" });
  await add({ name: "March", startsAt: "2028-02-29T18:30:00Z" });
  for (let i = 0; i < 20; i++)
    expect((await add({ startsAt: "2028-02-14T10:00:00Z" })).status).toBe(201);
  const month = await read();
  expect(month.events).toHaveLength(22);
  expect(month.events[0]).toMatchObject({ date: "2028-02-01", name: "First" });
  expect(month.events.at(-1)).toMatchObject({
    date: "2028-02-29",
    name: "Last",
  });
  expect(month.days[0]).toBe("2028-01-30");
  expect(month.days.at(-1)).toBe("2028-03-04");
  expect((await read({ q: "garden", status: "UPCOMING" })).events).toHaveLength(
    22,
  );
  const partial = await read({ q: "First" });
  expect(partial.events).toHaveLength(1);
  expect(partial.datesWithEvents.sort()).toEqual([
    "2028-02-01",
    "2028-02-14",
    "2028-02-29",
  ]);
  expect(await read({ q: "March" })).toMatchObject({
    events: [],
    hasEvents: true,
  });
  expect(await read({ status: "CANCELLED" })).toMatchObject({
    events: [],
    datesWithEvents: expect.arrayContaining(["2028-02-14"]),
    hasEvents: true,
  });
  const other = await organizer("other-calendar@example.com");
  const second = (await currentWedding((await findAccount(other.token))!))!;
  expect(await calendarMonth(second, date, eventQuery.parse({}))).toMatchObject(
    { events: [], hasEvents: false, datesWithEvents: [] },
  );
}, 30000);

test("lost responses and concurrent submissions replay only within the same wedding", async () => {
  const first = await organizer("retry@example.com");
  const key = crypto.randomUUID();
  expect((await add({}, origin, "")).status).toBe(400);
  expect((await add({}, origin, key, "")).status).toBe(428);
  const attempts = await Promise.all([
    add({}, origin, key),
    add({}, origin, key),
    add({}, origin, key),
  ]);
  expect(attempts.map((r) => r.status)).toEqual([201, 201, 201]);
  const bodies = await Promise.all(attempts.map((r) => r.json()));
  expect(bodies[1]).toEqual(bodies[0]);
  expect(bodies[2]).toEqual(bodies[0]);
  expect(bodies[0].data).not.toHaveProperty("idempotencyKey");
  expect(bodies[0].data).not.toHaveProperty("requestHash");
  expect((await add({ name: "Different event" }, origin, key)).status).toBe(
    409,
  );
  expect(await countEvents(first.id)).toBe(1);
  const second = await organizer("other-wedding@example.com");
  expect((await add({}, origin, key)).status).toBe(201);
  expect(await countEvents(second.id)).toBe(1);
}, 30000);

test("a timezone edit blocks a new write but allows a committed request to replay", async () => {
  const { id, token } = await organizer("timezone@example.com");
  const savedKey = crypto.randomUUID();
  const saved = await (await add({}, origin, savedKey)).json();
  const user = await findAccount(token);
  const updated = await editWedding(user!, { timezone: "Europe/London" }, tag);
  const replay = await add({}, origin, savedKey);
  expect(replay.status).toBe(201);
  expect(await replay.json()).toEqual(saved);
  const key = crypto.randomUUID();
  expect((await add({}, origin, key)).status).toBe(412);
  expect(await countEvents(id)).toBe(1);
  const confirmed = await add(
    { startsAt: "2028-11-12T19:30:00Z" },
    origin,
    key,
    weddingTag(updated!),
  );
  expect(confirmed.status).toBe(201);
  expect((await confirmed.json()).data.startsAt).toBe(
    "2028-11-12T19:30:00.000Z",
  );
  expect(await countEvents(id)).toBe(2);
}, 30000);
function item(
  id: string,
  match = "",
  changes?: object | null,
  source = origin,
) {
  const route =
    changes === undefined ? readEvent : changes === null ? DELETE : PATCH;
  return route(
    new Request(url + "/" + id, {
      method:
        changes === undefined ? "GET" : changes === null ? "DELETE" : "PATCH",
      headers: {
        origin: source,
        "If-Match": match,
        "Content-Type": "application/json",
      },
      body: changes ? JSON.stringify(changes) : undefined,
    }),
    { params: Promise.resolve({ id }) },
  );
}
test("coordinator selection is wedding scoped, optional and revision protected", async () => {
  const other = await organizer("another-creator@example.com");
  const foreign = (await findAccount(other.token))!;
  const owner = await organizer("coordinator-owner@example.com");
  const creator = (await findAccount(owner.token))!;
  const wedding = (await currentWedding(creator))!;
  const member = (await signup({
    name: "Event Manager",
    email: "event-manager@example.com",
    password: "a long test password",
  }))!;
  const manager = member.account.id;
  const scope = { _id: manager, weddingId: owner.id };
  await User.updateOne(
    { _id: manager },
    { $set: { weddingId: owner.id, role: "MANAGER" } },
  );
  const directory = await coordinatorDirectory(owner.id);
  expect(directory).toHaveLength(2);
  expect(directory).toContainEqual({
    id: manager,
    name: "Event Manager",
    role: "MANAGER",
    isCreator: false,
  });
  expect((await add({ coordinatorId: "bad" })).status).toBe(400);
  expect((await add({ coordinatorId: foreign.id })).status).toBe(422);
  const key = crypto.randomUUID();
  const { data } = await (
    await add({ coordinatorId: creator.id }, origin, key)
  ).json();
  expect(data.coordinatorId).toBe(creator.id);
  expect((await add({ coordinatorId: manager }, origin, key)).status).toBe(409);
  token = member.token;
  const match = eventTag(data, wedding.revision);
  expect(
    (await item(data.id, match, { coordinatorId: foreign.id })).status,
  ).toBe(422);
  const assigned = (
    await (await item(data.id, match, { coordinatorId: manager })).json()
  ).data;
  expect(assigned.coordinatorId).toBe(manager);
  expect((await findAccount(member.token))?.role).toBe("MANAGER");
  expect((await item(data.id, match, { coordinatorId: null })).status).toBe(
    412,
  );
  const edit = await item(data.id, eventTag(assigned, wedding.revision), {
    description: "Keep assignment",
  });
  const saved = (await edit.json()).data;
  expect(saved.coordinatorId).toBe(manager);
  expect((await (await list()).json()).data[0].coordinatorId).toBe(manager);
  const month = await calendarMonth(
    wedding,
    "2028-11-12",
    eventQuery.parse({}),
  );
  expect(month.events[0].coordinatorId).toBe(manager);
  token = owner.token;
  const cleared = (
    await (
      await item(data.id, eventTag(saved, wedding.revision), {
        coordinatorId: null,
      })
    ).json()
  ).data;
  expect(cleared).not.toHaveProperty("coordinatorId");
  await User.updateOne(scope, { $set: { status: "DISABLED" } });
  expect(await coordinatorDirectory(owner.id)).toHaveLength(1);
  const latest = eventTag(cleared, wedding.revision);
  const denied = await item(data.id, latest, { coordinatorId: manager });
  expect(denied.status).toBe(422);
  expect((await denied.json()).error.code).toBe("COORDINATOR_UNAVAILABLE");
  const cancelled = (
    await (await item(data.id, latest, { status: "CANCELLED" })).json()
  ).data;
  expect(
    (
      await item(data.id, eventTag(cancelled, wedding.revision), {
        coordinatorId: creator.id,
      })
    ).status,
  ).toBe(409);
}, 30000);

test("private covers follow event saves and publication is independent", async () => {
  const owner = await organizer("cover@example.com");
  const bytes = await sharp({
    create: { width: 360, height: 360, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const send = (body: BodyInit) =>
    upload(
      new Request(url + "/covers", {
        method: "POST",
        headers: { origin, "Content-Type": "image/png" },
        body,
      }),
    );
  const stage = async () =>
    (await (await send(new Uint8Array(bytes))).json()).data.id;
  const read = (id: string) => preview(new Request(url + "/covers?id=" + id));
  expect((await send("invalid")).status).toBe(422);
  const coverMediaId = await stage();
  const image = await read(coverMediaId);
  expect(image.headers.get("content-type")).toBe("image/webp");
  expect(await sharp(await image.arrayBuffer()).metadata()).toMatchObject({
    format: "webp",
    width: 360,
    height: 360,
  });
  await organizer("foreign-cover@example.com");
  expect((await read(coverMediaId)).status).toBe(404);
  expect((await add({ coverMediaId })).status).toBe(422);
  token = owner.token;
  tag = weddingTag((await currentWedding((await findAccount(token))!))!);
  const key = crypto.randomUUID();
  const draft = { coverMediaId, coverPosition: 0 };
  let { data } = await (await add(draft, origin, key)).json();
  expect(data.coverMediaId).toBe(coverMediaId);
  expect(data.coverPosition).toBe(0);
  expect((await add(draft, origin, key)).status).toBe(201);
  expect((await add({ coverMediaId })).status).toBe(422);
  const save = async (change: object) => {
    const response = await item(data.id, eventTag(data, 0), change);
    expect(response.status).toBe(200);
    data = (await response.json()).data;
  };
  const first = eventTag(data, 0);
  expect((await item(data.id, first, { coverPosition: 101 })).status).toBe(400);
  await save({ coverPosition: 100 });
  expect((await (await item(data.id)).json()).data.coverPosition).toBe(100);
  await save({ coverPosition: null });
  expect(data).not.toHaveProperty("coverPosition");
  await save({ coverPosition: 25 });
  await save({ published: true });
  expect(data.coverPosition).toBe(25);
  expect(data.published).toBe(true);
  const replacement = await stage();
  expect(
    (await item(data.id, first, { coverMediaId: replacement })).status,
  ).toBe(412);
  expect((await read(coverMediaId)).status).toBe(200);
  await save({ coverMediaId: replacement });
  expect(data).not.toHaveProperty("coverPosition");
  expect((await read(coverMediaId)).status).toBe(404);
  expect(data.published).toBe(true);
  await save({ published: false });
  expect(data.published).toBe(false);
  await save({ coverMediaId: null });
  expect((await read(replacement)).status).toBe(404);
  const last = await stage();
  await save({ coverMediaId: last });
  await save({ published: true });
  await save({ status: "CANCELLED" });
  expect(data.published).toBe(false);
  expect(
    (await item(data.id, eventTag(data, 0), { published: true })).status,
  ).toBe(409);
  await save({ status: "UPCOMING" });
  expect(data.published).toBe(false);
  expect((await item(data.id, eventTag(data, 0), null)).status).toBe(204);
  expect((await read(last)).status).toBe(404);
}, 30000);

test("the deployment CLI creates task and expense indexes with auto-indexing disabled", async () => {
  const name = "test_index_deployment";
  await promisify(execFile)(
    process.execPath,
    ["--conditions=react-server", "scripts/auth-indexes.mjs"],
    {
      env: { ...process.env, MONGODB_URI: db.getUri(), DB_NAME: name },
    },
  );
  const client = await mongoose.mongo.MongoClient.connect(db.getUri());
  try {
    const indexes = await client.db(name).collection("tasks").indexes();
    expect(
      await client.db(name).collection("expenseReceipts").indexes(),
    ).toContainEqual(
      expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }),
    );
    expect(
      await client.db(name).collection("expenses").indexes(),
    ).toContainEqual(
      expect.objectContaining({
        key: { weddingId: 1, "createdBy.userId": 1, idempotencyKey: 1 },
        unique: true,
      }),
    );
    expect(
      await client.db(name).collection("taskStarterReceipts").indexes(),
    ).toContainEqual(
      expect.objectContaining({
        key: { weddingId: 1, userId: 1, idempotencyKey: 1 },
        unique: true,
      }),
    );
    for (const [key] of Task.schema.indexes())
      expect(
        indexes.some(
          (index) => JSON.stringify(index.key) === JSON.stringify(key),
        ),
      ).toBe(true);
    expect(indexes).toContainEqual(
      expect.objectContaining({
        key: { weddingId: 1, "createdBy.userId": 1, idempotencyKey: 1 },
        unique: true,
      }),
    );
  } finally {
    await client.close();
  }
}, 30000);

test("expense edits and deletion require current Admin access, wedding scope and an unchanged revision", async () => {
  const owner = await organizer("phase2-expenses@example.com");
  const admin = (await findAccount(owner.token))!;
  const manager = (await signup({
    name: "Manager",
    email: "expense-manager@example.com",
    password: "a long test password",
  }))!;
  const event = (await (await add()).json()).data;
  const [category] = await expenseCategories(owner.id);
  await User.updateOne(
    { _id: manager.account.id },
    { $set: { weddingId: owner.id, role: "MANAGER" } },
  );
  token = manager.token;
  const url = origin + "/api/v1/expenses";
  const headers = {
    origin,
    "Content-Type": "application/json",
    "X-Expected-Wedding-Id": owner.id,
    "X-Expected-Account-Id": manager.account.id,
    "Idempotency-Key": crypto.randomUUID(),
  };
  const post = () =>
    saveExpense(
      new Request(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          title: "Flowers",
          amountPaise: 985,
          expenseDate: "2027-01-01",
          categoryId: category.id,
          paidBy: "Family",
          eventId: event.id,
          notes: "Advance",
        }),
      }),
    );
  const created = await post();
  expect(created.status).toBe(201);
  const originalResponse = await created.json();
  const { id } = originalResponse.data;
  const ctx = { params: Promise.resolve({ id }) };
  const get = () => readExpense(new Request(url + "/" + id), ctx);
  const mutate = (tag: string, body?: object) =>
    (body ? patchExpense : deleteExpense)(
      new Request(url + "/" + id, {
        method: body ? "PATCH" : "DELETE",
        headers: { ...headers, ...(tag ? { "If-Match": tag } : {}) },
        body: JSON.stringify(body),
      }),
      ctx,
    );
  await Expense.collection.updateOne(
    { _id: new mongoose.Types.ObjectId(id) },
    { $unset: { revision: 1 } },
  );
  const read = await get();
  expect(read.status).toBe(200);
  const original = read.headers.get("ETag")!;
  expect((await mutate(original, { title: "Update" })).status).toBe(403);
  expect((await mutate(original)).status).toBe(403);
  expect(
    await changeExpense(
      { ...admin, id: manager.account.id },
      owner.id,
      id,
      original,
      null,
    ),
  ).toBe("denied");
  token = owner.token;
  headers["X-Expected-Account-Id"] = admin.id;
  expect((await mutate("")).status).toBe(428);
  expect((await mutate(original, { createdBy: "Other" })).status).toBe(400);
  await Category.updateOne(
    { _id: category.id, weddingId: owner.id },
    { $set: { archived: true } },
  );
  await WeddingEvent.updateOne(
    { _id: event.id, weddingId: owner.id },
    { $set: { status: "CANCELLED" } },
  );
  const patch = {
    amountPaise: 101,
    notes: null,
    categoryId: category.id.toUpperCase(),
    eventId: event.id.toUpperCase(),
  };
  const results = await Promise.all([
    mutate(original, patch),
    mutate(original, patch),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 412]);
  const latest = await get();
  const data = (await latest.json()).data;
  expect(data).toMatchObject({
    amountPaise: 101,
    createdBy: "Manager",
    archived: true,
    cancelled: true,
    revision: 1,
  });
  expect(data.notes).toBeUndefined();
  expect((await mutate(original)).status).toBe(412);
  const unlinked = await mutate(latest.headers.get("ETag")!, { eventId: null });
  expect(unlinked.status).toBe(200);
  const current = unlinked.headers.get("ETag")!;
  expect((await mutate(current, { eventId: event.id })).status).toBe(422);
  const other = await organizer("phase2-other@example.com");
  headers["X-Expected-Account-Id"] = (await findAccount(other.token))!.id;
  headers["X-Expected-Wedding-Id"] = other.id;
  expect((await get()).status).toBe(404);
  expect((await mutate(current)).status).toBe(404);
  token = manager.token;
  headers["X-Expected-Account-Id"] = manager.account.id;
  headers["X-Expected-Wedding-Id"] = owner.id;
  const replay = await post();
  expect(replay.status).toBe(201);
  expect(await replay.json()).toEqual(originalResponse);
  expect((await (await get()).json()).data).toMatchObject({
    amountPaise: 101,
    revision: 2,
  });
  expect(await Expense.countDocuments({ weddingId: owner.id })).toBe(1);
  // Pre-snapshot expenses must also replay the original payment.
  const stored = await Expense.collection.findOne({
    _id: new mongoose.Types.ObjectId(id),
    weddingId: new mongoose.Types.ObjectId(owner.id),
  });
  expect(stored?.creationSnapshot?.amountPaise).toBe(985);
  await Expense.collection.updateOne(
    { _id: stored!._id, weddingId: stored!.weddingId },
    { $unset: { creationSnapshot: 1 } },
  );
  expect(await (await post()).json()).toEqual(originalResponse);
  await User.updateOne(
    { _id: manager.account.id, weddingId: owner.id },
    { $set: { role: "ADMIN" } },
  );
  expect((await mutate(current)).status).toBe(204);
  expect((await get()).status).toBe(404);
  expect((await post()).status).toBe(409);
  expect(
    (await (await expenses(new Request(url))).json()).pagination,
  ).toMatchObject({ total: 0, totalPaise: "0" });
});
test("expenses validate links and identity, protect retries and total every page exactly", async () => {
  const endpoint = origin + "/api/v1/expenses";
  const get = (q = "") => expenses(new Request(endpoint + q));
  token = undefined;
  expect((await get()).status).toBe(401);
  const other = await organizer("expense-other@example.com");
  const otherCategory = (await expenseCategories(other.id))[0];
  const foreign = (await (await add()).json()).data;
  const owner = await organizer("expense-owner@example.com");
  const account = (await findAccount(owner.token))!;
  const event = (await (await add()).json()).data;
  const [category, archived] = await expenseCategories(owner.id);
  await Category.updateOne(
    { weddingId: owner.id, _id: archived.id },
    { $set: { archived: true } },
  );
  const payload = {
    title: "Venue fee",
    paidBy: "Family member",
    categoryId: category.id,
    expenseDate: "2027-02-28",
    amountPaise: 1000000,
  };
  const post = (
    patch: object = {},
    key: string = crypto.randomUUID(),
    scope = owner.id,
  ) =>
    saveExpense(
      new Request(endpoint, {
        method: "POST",
        headers: {
          origin,
          "Content-Type": "application/json",
          "X-Expected-Account-Id": account.id,
          "X-Expected-Wedding-Id": scope,
          "Idempotency-Key": key,
        },
        body: JSON.stringify({ ...payload, ...patch }),
      }),
    );
  expect((await post({}, crypto.randomUUID(), other.id)).status).toBe(412);
  expect((await post({ amountPaise: -1 })).status).toBe(400);
  for (const patch of [
    { categoryId: otherCategory.id },
    { categoryId: archived.id },
    { eventId: foreign.id },
    { categoryId: (await taskCategories(owner.id))[0].id },
  ])
    expect((await post(patch)).status).toBe(422);
  expect((await (await get()).json()).pagination.totalPaise).toBe("0");
  const key = crypto.randomUUID();
  const responses = await Promise.all([
    post({ eventId: event.id }, key),
    post({ eventId: event.id }, key),
  ]);
  expect(responses.map((r) => r.status)).toEqual([201, 201]);
  const [a, b] = await Promise.all(
    responses.map(async (r) => (await r.json()).data),
  );
  expect(a).toEqual(b);
  expect(a.createdBy).toBe("Organizer");
  expect(a).not.toHaveProperty("requestHash");
  // A lost response may be retried after the linked event becomes unavailable.
  await WeddingEvent.updateOne(
    { _id: event.id, weddingId: owner.id },
    { $set: { status: "CANCELLED" } },
  );
  expect((await post({ eventId: event.id })).status).toBe(422);
  expect((await (await post({ eventId: event.id }, key)).json()).data).toEqual(
    a,
  );
  expect((await post({}, key)).status).toBe(409);
  expect(await Expense.countDocuments({ weddingId: owner.id })).toBe(1);
  expect((await post({ amountPaise: 50 }, key)).status).toBe(409);
  expect(
    (await post({ amountPaise: 500000, expenseDate: "2027-02-27" })).status,
  ).toBe(201);
  const page = await (await get("?limit=1")).json();
  expect(page.pagination).toMatchObject({
    total: 2,
    totalPaise: "1500000",
    totalPages: 2,
  });
  expect(page.data[0]).toMatchObject({
    id: a.id,
    event: event.name,
    category: category.name,
  });
  expect(
    (await (await get("?page=2&limit=1")).json()).data[0].amountPaise,
  ).toBe(500000);
  expect((await post({ amountPaise: Number.MAX_SAFE_INTEGER })).status).toBe(
    201,
  );
  expect((await (await get()).json()).pagination.totalPaise).toBe(
    "9007199256240991",
  );
  expect(await Expense.countDocuments({ weddingId: owner.id })).toBe(3);
  token = other.token;
  expect((await (await get()).json()).data).toEqual([]);
  expect((await post()).status).toBe(412);
});

test("expense analytics groups actual payments, isolates weddings and keeps historical labels", async () => {
  const get = (search = "") =>
    report(new Request(origin + "/api/v1/expenses/summary" + search));
  token = undefined;
  expect((await get()).status).toBe(401);
  const other = await organizer("another-report@example.com");
  const owner = await organizer("report@example.com");
  const user = (await findAccount(owner.token))!;
  const [category] = await expenseCategories(owner.id);
  const event = (await (await add()).json()).data;
  const sample = {
    weddingId: owner.id,
    categoryId: category.id,
    title: "Flowers",
    expenseDate: "2027-02-01",
    amountPaise: 10,
    paidBy: "Family",
    createdBy: { userId: user.id, displayName: user.name },
    requestHash: "private",
  };
  await Expense.insertMany(
    [
      { ...sample, eventId: event.id },
      { ...sample, amountPaise: 11, expenseDate: "2027-02-02" },
      { ...sample, deletedAt: new Date(), amountPaise: 99 },
    ].map((row) => ({ ...row, idempotencyKey: crypto.randomUUID() })),
  );
  await Category.updateOne(
    { weddingId: owner.id, _id: category.id },
    { $set: { archived: true } },
  );
  await WeddingEvent.updateOne(
    { weddingId: owner.id, _id: event.id },
    { $set: { status: "CANCELLED" } },
  );
  expect((await get("?start=2027-02-02&end=2027-02-01")).status).toBe(400);
  const response = await get();
  expect(response.status).toBe(200);
  const { data } = await response.json();
  expect(data).toMatchObject({
    count: 2,
    totalPaise: "21",
    averagePaise: "11",
    categories: [{ name: category.name + " (Archived)", paise: "21" }],
    events: [
      { id: "none", paise: "11" },
      { name: event.name + " (Cancelled)", paise: "10" },
    ],
  });
  expect(data.days).toHaveLength(2);
  expect(data.top[0].amountPaise).toBe(11);
  expect(JSON.stringify(data)).not.toContain("requestHash");
  expect(
    (await (await get("?eventId=none&start=2027-02-02&end=2027-02-02")).json())
      .data.totalPaise,
  ).toBe("11");
  expect(
    (
      await (
        await get("?categoryId=" + category.id + "&eventId=" + event.id)
      ).json()
    ).data.count,
  ).toBe(1);
  const overview = await expenseSummary(
    { id: owner.id, timezone: "Asia/Kolkata" },
    {},
    true,
  );
  expect(overview.totalPaise).toBe(data.totalPaise);
  expect(overview.recent).toHaveLength(2);
  token = other.token;
  expect((await (await get()).json()).data).toMatchObject({
    count: 0,
    totalPaise: "0",
    events: [],
    categories: [],
    recent: [],
  });
}, 30000);

test("starter imports are scoped, atomic, repeatable and safe across overlapping selections", async () => {
  const first = await organizer("first-starter@example.com");
  const account = (await findAccount(first.token))!;
  const post = (
    ids: string[],
    key: string = crypto.randomUUID(),
    target = first.id,
  ) =>
    importChecklist(
      new Request(origin + "/api/v1/tasks/starter", {
        method: "POST",
        headers: {
          origin,
          "Content-Type": "application/json",
          "X-Expected-Account-Id": account.id,
          "X-Expected-Wedding-Id": target,
          "Idempotency-Key": key,
        },
        body: JSON.stringify({ ids }),
      }),
    );
  expect((await post([])).status).toBe(400);
  expect((await post(["date", "date"])).status).toBe(400);
  expect((await post(["date", "invalid"])).status).toBe(400);
  expect((await post(["date"], crypto.randomUUID(), "other")).status).toBe(412);
  expect(await importedIds(first.id)).toEqual([]);
  const key = crypto.randomUUID();
  const response = await post(["date", "budget"], key);
  expect(response.status).toBe(200);
  const data = (await response.json()).data;
  expect(data.added).toEqual(["date", "budget"]);
  expect((await (await post(["date", "budget"], key)).json()).data).toEqual(
    data,
  );
  expect((await post(["guests"], key)).status).toBe(409);
  const emptyKey = crypto.randomUUID();
  const empty = await post(["budget", "date"], emptyKey);
  expect(empty.status).toBe(200);
  const emptyResult = { added: [], alreadyAdded: ["budget", "date"] };
  expect((await empty.json()).data).toEqual(emptyResult);
  expect(
    (await (await post(["date", "budget"], emptyKey)).json()).data,
  ).toEqual(emptyResult);
  expect((await post(["guests"], emptyKey)).status).toBe(409);
  expect(await importedIds(first.id)).not.toContain("guests");
  const results = await Promise.all([
    post(["venue", "guests"]),
    post(["venue", "menu"]),
  ]);
  const added = await Promise.all(
    results.map(async (r) => (await r.json()).data.added),
  );
  expect(added.flat().sort()).toEqual(["guests", "menu", "venue"]);
  const row = await Task.findOne({ weddingId: first.id, starterId: "date" })
    .lean()
    .orFail();
  expect(row.status).toBe("TODO");
  expect(row.assigneeId ?? row.dueAt ?? row.eventId).toBeUndefined();
  expect(row.categoryId).toBeTruthy();
  await Task.updateOne(
    { _id: row._id, weddingId: first.id },
    { $set: { deletedAt: new Date() } },
  );
  expect((await (await post(["date"])).json()).data).toEqual({
    added: [],
    alreadyAdded: ["date"],
  });
  expect((await post(starterIds)).status).toBe(200);
  expect(await importedIds(first.id)).toHaveLength(32);
  const second = await organizer("second-starter@example.com");
  expect(await importedIds(second.id)).toEqual([]);
  expect((await post(["date"])).status).toBe(412);
});

test("dashboard reserves 100% for fully completed checklists", async () => {
  const owner = await organizer("rounding@example.com");
  const account = (await findAccount(owner.token))!;
  const wedding = (await currentWedding(account))!;
  await Task.insertMany(
    Array.from({ length: 200 }, (_, i) => ({
      weddingId: owner.id,
      title: "Task " + i,
      createdBy: { userId: account.id, displayName: account.name },
      idempotencyKey: String(i),
      requestHash: "test",
      status: i === 199 ? "TODO" : "COMPLETED",
    })),
  );
  expect((await taskSummary(wedding)).percent).toBe(99);
  await Task.updateOne(
    { weddingId: owner.id, status: "TODO" },
    { $set: { status: "COMPLETED", completedAt: new Date() } },
  );
  expect((await taskSummary(wedding)).percent).toBe(100);
});

test("dashboard counts exclude deleted tasks and respect local dates and completion", async () => {
  const owner = await organizer("progress@example.com");
  const account = (await findAccount(owner.token))!;
  const wedding = (await currentWedding(account))!;
  expect(await taskSummary(wedding)).toMatchObject({
    total: 0,
    percent: 0,
    upcoming: [],
  });
  const midnight = clock(wedding.timezone).midnight.getTime();
  const day = 86400000;
  const dates = [-1, -1, 0, day, 7 * day, 8 * day, null, 0];
  await Task.insertMany(
    dates.map((offset, i) => ({
      weddingId: owner.id,
      title: "Test " + i,
      createdBy: { userId: account.id, displayName: account.name },
      idempotencyKey: String(i),
      requestHash: "test",
      status: i === 1 ? "COMPLETED" : i === 2 ? "IN_PROGRESS" : "TODO",
      deletedAt: i === 7 ? new Date() : undefined,
      dueAt: offset === null ? undefined : new Date(midnight + offset),
    })),
  );
  const summary = await taskSummary(wedding);
  expect(summary).toMatchObject({
    total: 7,
    percent: 14,
    overdue: 1,
    totals: { TODO: 5, IN_PROGRESS: 1, COMPLETED: 1 },
  });
  expect(summary.upcoming.map((t) => t.when)).toEqual([
    "Today",
    "Tomorrow",
    "In 7 days",
  ]);
});

test("task creation validates wedding links, retries, deadlines and pagination", async () => {
  const taskUrl = origin + "/api/v1/tasks";
  const foreign = await organizer("foreign-task@example.com");
  const outside = (await findAccount(foreign.token))!;
  const foreignEvent = (await (await add()).json()).data;
  const owner = await organizer("owner-task@example.com");
  const user = (await findAccount(owner.token))!;
  const expected = {
    "X-Expected-Account-Id": user.id,
    "X-Expected-Wedding-Id": owner.id,
  };
  const post = (
    body: object,
    key: string = crypto.randomUUID(),
    site = origin,
    scope: Record<string, string> = expected,
  ) =>
    createTask(
      new Request(taskUrl, {
        method: "POST",
        headers: {
          origin: site,
          ...scope,
          "content-type": "application/json",
          "Idempotency-Key": key,
        },
        body: JSON.stringify(body),
      }),
    );
  const get = (q = "") => tasks(new Request(taskUrl + q));
  token = undefined;
  expect((await get()).status).toBe(401);
  token = owner.token;
  const event = (await (await add()).json()).data;
  const category = (await taskCategories(owner.id))[0];
  const title = "Book photographer";
  for (const [header, value] of Object.entries(expected)) {
    expect(
      (await post({ title }, "missing", origin, { [header]: value })).status,
    ).toBe(428);
  }
  for (const scope of [
    { ...expected, "X-Expected-Account-Id": outside.id },
    { ...expected, "X-Expected-Wedding-Id": foreign.id },
  ]) {
    expect((await post({ title }, "stale", origin, scope)).status).toBe(412);
  }
  expect((await post({ title: "  " })).status).toBe(400);
  expect((await post({ title, status: "COMPLETED" })).status).toBe(400);
  expect((await post({ title }, "k", "https://other.example")).status).toBe(
    403,
  );
  for (const fields of [
    { assigneeId: outside.id },
    { eventId: foreignEvent.id },
    { categoryId: (await taskCategories(foreign.id))[0].id },
  ]) {
    const r = await post({ title, ...fields });
    expect(r.status).toBe(422);
    expect((await r.json()).error.details[0].field).toBe(
      Object.keys(fields)[0],
    );
  }
  const payload = {
    title,
    assigneeId: user.id,
    categoryId: category.id,
    eventId: event.id,
    dueDate: "2020-01-01",
  };
  const pair = await Promise.all([
    post(payload, "same"),
    post(payload, "same"),
  ]);
  expect(pair.map((r) => r.status)).toEqual([201, 201]);
  expect(await Task.countDocuments({ weddingId: owner.id })).toBe(1);
  expect((await post({ title }, "same")).status).toBe(409);
  const row = (await (await get()).json()).data[0];
  expect(row).toMatchObject({
    title,
    status: "TODO",
    priority: "MEDIUM",
    overdue: true,
    dueAt: "2020-01-01T18:29:59.999Z",
    assignee: user.name,
    assigneeIsCreator: true,
    event: event.name,
    category: category.name,
  });
  expect(row).not.toHaveProperty("requestHash");
  expect((await item(event.id, eventTag(event, 0), null)).status).toBe(409);
  expect(
    (await item(event.id, eventTag(event, 0), { status: "CANCELLED" })).status,
  ).toBe(200);
  expect((await post(payload)).status).toBe(422);
  expect((await post({ title: "Other", priority: "HIGH" })).status).toBe(201);
  expect((await (await get("?limit=1")).json()).data[0]).toMatchObject({
    title: "Other",
    overdue: false,
    priority: "HIGH",
  });
  expect((await (await get("?limit=1&page=2")).json()).data[0].id).toBe(row.id);
  const ctx = { params: Promise.resolve({ id: row.id }) };
  const endpoint = taskUrl + "/" + row.id;
  const detail = () => taskDetail(new Request(endpoint), ctx);
  const change = (tag: string, fields: object | null) => {
    const method = fields ? "PATCH" : "DELETE";
    return (fields ? patchTask : deleteTask)(
      new Request(endpoint, {
        method,
        headers: {
          origin,
          "Content-Type": "application/json",
          ...expected,
          "If-Match": tag,
        },
        body: fields ? JSON.stringify(fields) : undefined,
      }),
      ctx,
    );
  };
  const first = await detail();
  expect((await first.json()).data.createdBy).toBe(user.name);
  const original = first.headers.get("ETag")!;
  expect((await change("", null)).status).toBe(428);
  expect((await change(original, { assigneeId: outside.id })).status).toBe(422);
  expect((await change(original, { eventId: foreignEvent.id })).status).toBe(
    422,
  );
  expect((await change(original, { status: "INVALID" })).status).toBe(400);
  const edits = await Promise.all(
    ["A", "B"].map((description) =>
      change(original, { description, assigneeId: null, categoryId: null }),
    ),
  );
  expect(edits.map((r) => r.status).sort()).toEqual([200, 412]);
  const updated = edits.find((r) => r.ok)!;
  const edited = (await updated.json()).data;
  expect(edited.eventId).toBe(event.id);
  expect(edited.assigneeId).toBeUndefined();
  expect(edited.dueAt).toBe(row.dueAt);
  const complete = await change(updated.headers.get("etag")!, {
    status: "COMPLETED",
  });
  expect((await complete.json()).data).toMatchObject({
    completedAt: expect.any(String),
    overdue: false,
  });
  const done = complete.headers.get("etag")!;
  expect((await change(done, { title: "Locked" })).status).toBe(409);
  const reopened = await change(done, { status: "IN_PROGRESS" });
  const again = (await reopened.json()).data;
  expect(again.completedAt).toBeUndefined();
  expect(again.overdue).toBe(true);
  expect((await change(original, null)).status).toBe(412);
  token = foreign.token;
  expect((await detail()).status).toBe(404);
  expect((await change(done, null)).status).toBe(412);
  token = owner.token;
  expect((await change(reopened.headers.get("etag")!, null)).status).toBe(204);
  expect((await detail()).status).toBe(404);
  expect((await post(payload, "same")).status).toBe(409);
  expect((await (await get()).json()).data).toHaveLength(1);
  const coAdmin = (await signup({
    name: "Task Co-Admin",
    email: "task-coadmin@example.com",
    password: "a long test password",
  }))!;
  await User.updateOne(
    { _id: coAdmin.account.id },
    { $set: { weddingId: owner.id, role: "ADMIN" } },
  );
  const assigned = await post({
    title: "Confirm booking",
    assigneeId: coAdmin.account.id,
  });
  const assignedId = (await assigned.json()).data.id;
  const assignedDetail = await taskDetail(
    new Request(taskUrl + "/" + assignedId),
    { params: Promise.resolve({ id: assignedId }) },
  );
  expect((await assignedDetail.json()).data).toMatchObject({
    assigneeRole: "ADMIN",
    assigneeIsCreator: false,
  });
  token = foreign.token;
  expect((await post({ title })).status).toBe(412);
  expect((await (await get()).json()).data).toHaveLength(0);
}, 30000);

test("deadlines respect daylight saving and completed tasks never become overdue", () => {
  const end = deadline("2028-03-12", "America/New_York");
  expect(end.toISOString()).toBe("2028-03-13T03:59:59.999Z");
  expect(isOverdue("COMPLETED", end, end.getTime() + 1)).toBe(false);
  expect(isOverdue("TODO", undefined, end.getTime() + 1)).toBe(false);
});

test("event edits enforce ownership, time ordering and concurrent revisions", async () => {
  const first = await organizer("edit@example.com");
  const { data } = await (await add({ description: "Note" })).json();
  const match = eventTag(data, 0);
  expect((await item(data.id, "", { name: "Test" })).status).toBe(428);
  expect(
    (await item(data.id, match, null, "https://other.example")).status,
  ).toBe(403);
  expect((await item(data.id, match, { endsAt: input.startsAt })).status).toBe(
    422,
  );
  expect(
    (await item(data.id, match, { published: true, name: "Mixed" })).status,
  ).toBe(400);
  const edits = await Promise.all(
    ["One", "Two"].map((name) =>
      item(data.id, match, { name, location: { city: "Delhi" } }),
    ),
  );
  expect(edits.map((r) => r.status).sort()).toEqual([200, 412]);
  const saved = (await (await item(data.id)).json()).data;
  expect(saved).toMatchObject({
    revision: 1,
    description: "Note",
    location: { venueName: "Garden", city: "Delhi" },
  });
  expect((await item(data.id, match, null)).status).toBe(412);
  const cleared = await item(data.id, eventTag(saved, 0), {
    description: null,
  });
  expect((await cleared.json()).data).not.toHaveProperty("description");
  await organizer("other-edit@example.com");
  expect((await item(data.id)).status).toBe(404);
  expect((await item(data.id, match, null)).status).toBe(404);
  token = first.token;
  expect((await item(data.id)).status).toBe(200);
});
test("only an explicit reactivation unlocks a cancelled event before its end", async () => {
  await organizer("reactivate@example.com");
  const { data } = await (await add()).json();
  const first = eventTag(data, 0);
  expect((await item(data.id, first, { status: "UPCOMING" })).status).toBe(409);
  const cancelled = (
    await (await item(data.id, first, { status: "CANCELLED" })).json()
  ).data;
  expect(cancelled.canReactivate).toBe(true);
  const tag = eventTag(cancelled, 0);
  expect((await item(data.id, tag, { name: "Edited" })).status).toBe(409);
  expect(
    (await item(data.id, tag, { status: "UPCOMING", name: "Edited" })).status,
  ).toBe(400);
  expect((await item(data.id, first, { status: "UPCOMING" })).status).toBe(412);
  const restored = (
    await (await item(data.id, tag, { status: "UPCOMING" })).json()
  ).data;
  expect(restored).toMatchObject({
    id: data.id,
    name: data.name,
    status: "UPCOMING",
    canReactivate: false,
    published: false,
    revision: 2,
  });
  expect(
    (await item(data.id, eventTag(restored, 0), { name: "Edited" })).status,
  ).toBe(200);
  expect((await (await list()).json()).data).toHaveLength(1);
});

test("completion locks edits, cancellation and late reactivation even with a current revision", async () => {
  await organizer("ended@example.com");
  const { data } = await (await add()).json();
  const tag = eventTag(data, 0);
  // Simulate the scheduled end passing without changing the organizer's edit tag.
  await WeddingEvent.updateOne(
    { _id: data.id },
    {
      startsAt: new Date("2020-01-01T10:00:00Z"),
      endsAt: new Date("2020-01-01T12:00:00Z"),
    },
  );
  expect((await (await item(data.id)).json()).data.status).toBe("COMPLETED");
  for (const change of [
    { name: "Edited" },
    { status: "CANCELLED" },
    { status: "UPCOMING" },
    { startsAt: input.startsAt, endsAt: null },
  ]) {
    expect((await item(data.id, tag, change)).status).toBe(409);
  }
  await WeddingEvent.updateOne(
    { _id: data.id },
    { status: "CANCELLED", $unset: { endsAt: 1 } },
  );
  expect((await (await item(data.id)).json()).data).toMatchObject({
    status: "CANCELLED",
    canReactivate: false,
  });
  expect((await item(data.id, tag, { status: "UPCOMING" })).status).toBe(409);
});

test("literal search, computed completion, cancellation and deletion with scoped links", async () => {
  const user = await organizer("manage@example.com");
  const key = crypto.randomUUID();
  const { data } = await (
    await add({ name: "Music [Live]" }, origin, key)
  ).json();
  await add({ startsAt: "2020-01-01T10:00:00Z" });
  expect((await (await list("?q=%5Blive%5D")).json()).data).toHaveLength(1);
  expect(
    (await (await list("?status=COMPLETED&q=garden")).json()).data,
  ).toHaveLength(1);
  expect((await (await list("?status=UPCOMING")).json()).data).toHaveLength(1);
  const eventId = new mongoose.Types.ObjectId(data.id);
  const weddingId = new mongoose.Types.ObjectId(user.id);
  const tasks = mongoose.connection.collection("tasks");
  await tasks.insertMany([
    { weddingId, eventId },
    { weddingId: new mongoose.Types.ObjectId(), eventId },
  ]);
  const match = eventTag(data, 0);
  const blocked = await item(data.id, match, null);
  expect(blocked.status).toBe(409);
  expect((await blocked.json()).error.details).toEqual([
    { field: "tasks", message: "1" },
  ]);
  const cancelled = (
    await (await item(data.id, match, { status: "CANCELLED" })).json()
  ).data;
  expect(cancelled).toMatchObject({ status: "CANCELLED", published: false });
  expect((await (await list("?status=CANCELLED")).json()).data).toHaveLength(1);
  expect((await (await list("?status=UPCOMING")).json()).data).toHaveLength(0);
  await tasks.deleteOne({ weddingId, eventId });
  expect((await item(data.id, eventTag(cancelled, 0), null)).status).toBe(204);
  expect((await item(data.id)).status).toBe(404);
  expect((await add({ name: "Music [Live]" }, origin, key)).status).toBe(409);
});
test("category lifecycle and combined task filters stay scoped and preserve archived labels", async () => {
  const other = await organizer("other-filter@example.com");
  const owner = await organizer("filter-owner@example.com");
  const me = (await findAccount(owner.token))!;
  const headers = {
    origin,
    "Content-Type": "application/json",
    "X-Expected-Account-Id": me.id,
    "X-Expected-Wedding-Id": owner.id,
  };
  const url = origin + "/api/v1/categories";
  const addName = (name: string) =>
    addCategory(
      new Request(url, {
        method: "POST",
        headers,
        body: JSON.stringify({ kind: "TASK", name }),
      }),
    );
  const item = (id: string, tag?: string, name?: string) => {
    const method =
      tag === undefined ? "GET" : name === undefined ? "DELETE" : "PATCH";
    return (
      method === "GET"
        ? getCategory
        : method === "DELETE"
          ? archiveCategory
          : renameCategory
    )(
      new Request(url + "/" + id, {
        method,
        headers: { ...headers, "If-Match": tag ?? "" },
        body: name === undefined ? undefined : JSON.stringify({ name }),
      }),
      { params: Promise.resolve({ id }) },
    );
  };
  const created = await addName("  Bridal   Jewellery ");
  expect(created.status).toBe(201);
  const category = (await created.json()).data;
  expect(category.name).toBe("Bridal Jewellery");
  const tag = created.headers.get("etag")!;
  expect((await addName("bridal jewellery")).status).toBe(409);
  expect((await addName("  ")).status).toBe(400);
  const defaults = await taskCategories(owner.id);
  const locked = defaults.find((c) => c.isDefault)!;
  expect((await item(locked.id, "tag")).status).toBe(403);
  expect((await item(category.id, "", "New")).status).toBe(428);
  const taskUrl = origin + "/api/v1/tasks";
  const post = (body: object) =>
    createTask(
      new Request(taskUrl, {
        method: "POST",
        headers: { ...headers, "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify(body),
      }),
    );
  const list = async (q: string) =>
    (await (await tasks(new Request(taskUrl + "?" + q))).json()).data;
  expect((await post({ title: "Florist", priority: "LOW" })).status).toBe(201);
  expect(
    (
      await post({
        title: "Accessories",
        description: "Confirm [Gold]",
        priority: "HIGH",
        assigneeId: me.id,
        categoryId: category.id,
        dueDate: "2020-02-12",
      })
    ).status,
  ).toBe(201);
  expect(
    await list(
      "view=mine&q=%5Bgold%5D&priority=HIGH,MEDIUM&status=TODO,IN_PROGRESS&due=overdue&categoryId=" +
        category.id,
    ),
  ).toHaveLength(1);
  expect(await list("view=mine&assigneeId=none")).toHaveLength(1);
  const wedding = (await currentWedding(me))!;
  const query = { page: 2, limit: 1, layout: "board", sort: "high" } as const;
  const board = await listTasks(wedding, query, me.id, true);
  expect(board.pagination.total).toBe(2);
  expect(board.data.map((t) => t.title)).toEqual(["Accessories", "Florist"]);
  expect(
    (
      await listTasks(wedding, { ...query, view: "mine" }, me.id, true)
    ).data.map((t) => t.title),
  ).toEqual(["Accessories"]);
  expect(await list("layout=board&sort=high&limit=1&page=2")).toMatchObject([
    { title: "Florist" },
  ]);
  expect(
    await list("due=none&assigneeId=none&eventId=none&categoryId=none"),
  ).toMatchObject([{ title: "Florist" }]);
  for (const sort of ["earliest", "latest", "high", "az", "newest"])
    expect((await list("sort=" + sort + "&limit=1"))[0].title).toBe(
      "Accessories",
    );
  for (const sort of ["low", "za", "oldest"])
    expect((await list("sort=" + sort + "&limit=1"))[0].title).toBe("Florist");
  expect((await tasks(new Request(taskUrl + "?status=INVALID"))).status).toBe(
    400,
  );
  const renamed = await item(category.id, tag, "Jewellery");
  expect(renamed.status).toBe(200);
  expect((await renamed.json()).data.count).toBe(1);
  expect((await item(category.id, tag)).status).toBe(412);
  token = other.token;
  expect((await item(category.id)).status).toBe(404);
  expect(await list("categoryId=" + category.id)).toHaveLength(0);
  token = owner.token;
  expect((await item(category.id, renamed.headers.get("etag")!)).status).toBe(
    204,
  );
  expect((await list("view=mine"))[0].category).toBe("Jewellery");
  const selected = "none," + category.id;
  expect(await taskCategories(owner.id, selected)).toContainEqual(
    expect.objectContaining({
      id: category.id,
      name: "Jewellery",
      archived: true,
    }),
  );
  for (const options of [
    await taskCategories(owner.id),
    await taskCategories(owner.id, locked.id),
    await taskCategories(other.id, selected),
  ]) {
    expect(options.some((c) => c.id === category.id)).toBe(false);
  }
  expect(await list("categoryId=" + category.id)).toMatchObject([
    { category: "Jewellery" },
  ]);
  expect(
    (await post({ title: "Another", categoryId: category.id })).status,
  ).toBe(422);
  expect((await addName("JEWELLERY")).status).toBe(409);
  const active = await listCategories(
    new Request(url + "?kind=TASK&limit=100"),
  );
  expect((await active.json()).data).not.toContainEqual(
    expect.objectContaining({ id: category.id }),
  );
}, 30000);
test("expense filters distinguish duplicate event names in the wedding timezone", async () => {
  const wedding = await organizer("expense-labels@example.com");
  const first = (await (await add()).json()).data;
  const second = (
    await (await add({ startsAt: "2028-11-12T22:00:00Z" })).json()
  ).data;
  const unique = (await (await add({ name: "Reception" })).json()).data;
  await WeddingEvent.updateOne(
    { _id: second.id, weddingId: wedding.id },
    { $set: { status: "CANCELLED" } },
  );
  const { events } = await expenseOptions(wedding.id, "Asia/Kolkata");
  expect(events).toEqual(
    expect.arrayContaining([
      { id: first.id, name: "Sangeet · 12 Nov 2028, 19:30" },
      { id: second.id, name: "Sangeet · 13 Nov 2028, 03:30 (Cancelled)" },
      { id: unique.id, name: "Reception" },
      { id: "none", name: "No linked event" },
    ]),
  );
});
test("expense history combines literal search, event and date filters with precise totals and Admin-only categories", async () => {
  const wedding = await organizer("expense-phase3@example.com");
  const admin = (await findAccount(wedding.token))!;
  const event = (await (await add()).json()).data;
  const [fixed] = await expenseCategories(wedding.id);
  const headers = {
    origin,
    "Content-Type": "application/json",
    "X-Expected-Account-Id": admin.id,
    "X-Expected-Wedding-Id": wedding.id,
  };
  const url = origin + "/api/v1/categories";
  const create = (name: string) =>
    addCategory(
      new Request(url, {
        method: "POST",
        headers,
        body: JSON.stringify({ kind: "EXPENSE", name }),
      }),
    );
  const edit = (id: string, tag: string, name?: string) =>
    (name ? renameCategory : archiveCategory)(
      new Request(url + "/" + id, {
        method: name ? "PATCH" : "DELETE",
        headers: { ...headers, "If-Match": tag },
        body: name ? JSON.stringify({ name }) : undefined,
      }),
      { params: Promise.resolve({ id }) },
    );
  const created = await create("  Floral   Design ");
  expect(created.status).toBe(201);
  const { id } = (await created.json()).data;
  const tag = created.headers.get("ETag")!;
  expect((await create("a".repeat(51))).status).toBe(400);
  expect((await create("floral design")).status).toBe(409);
  expect((await edit(fixed.id, tag)).status).toBe(403);
  const record = (amountPaise: number, patch: object = {}) =>
    saveExpense(
      new Request(origin + "/api/v1/expenses", {
        method: "POST",
        headers: { ...headers, "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          title: "Flowers",
          amountPaise,
          categoryId: id,
          expenseDate: "2027-01-02",
          paidBy: "Priya",
          ...patch,
        }),
      }),
    );
  expect(
    (await record(105, { notes: "[Gold]", eventId: event.id })).status,
  ).toBe(201);
  expect((await record(215, { title: "[Gold] flowers" })).status).toBe(201);
  expect(
    (await record(555, { categoryId: fixed.id, expenseDate: "2027-01-03" }))
      .status,
  ).toBe(201);
  const list = async (q: string) =>
    (await expenses(new Request(origin + "/api/v1/expenses?" + q))).json();
  const search =
    "q=%5Bgold%5D&start=2027-01-02&end=2027-01-02&eventId=none," +
    event.id +
    "&categoryId=" +
    id;
  const result = await list(search + "&limit=1&sort=high");
  expect(result.pagination).toMatchObject({
    total: 2,
    totalPages: 2,
    overallTotal: 3,
    totalPaise: "875",
    matchingPaise: "320",
  });
  expect(result.data[0].amountPaise).toBe(215);
  expect((await list(search + "&sort=low")).data[0].amountPaise).toBe(105);
  expect((await list("q=priya&sort=oldest")).data[2].amountPaise).toBe(555);
  expect((await list("q=.*")).pagination.matchingPaise).toBe("0");
  expect((await list("eventId=none")).pagination.total).toBe(2);
  const manager = (await signup({
    name: "Manager",
    email: "expense-viewer@example.com",
    password: "a long test password",
  }))!;
  await User.updateOne(
    { _id: manager.account.id },
    { $set: { weddingId: wedding.id, role: "MANAGER" } },
  );
  token = manager.token;
  headers["X-Expected-Account-Id"] = manager.account.id;
  expect((await create("Other custom")).status).toBe(403);
  expect((await edit(id, tag, "Oops")).status).toBe(403);
  expect((await edit(id, tag)).status).toBe(403);
  expect((await list(search)).data).toHaveLength(2);
  await User.updateOne(
    { _id: manager.account.id, weddingId: wedding.id },
    { $set: { role: "ADMIN" } },
  );
  const renamed = await edit(id, tag, "Florist");
  expect(renamed.status).toBe(200);
  expect((await renamed.json()).data.count).toBe(2);
  expect((await edit(id, tag)).status).toBe(412);
  expect((await edit(id, renamed.headers.get("etag")!)).status).toBe(204);
  expect((await create("florist")).status).toBe(409);
  expect((await record(50)).status).toBe(422);
  expect((await list(search)).data[0].category).toBe("Florist");
  const rows = (
    await (await listCategories(new Request(url + "?kind=EXPENSE"))).json()
  ).data;
  expect(rows).toContainEqual(
    expect.objectContaining({ id, archived: true, count: 2, kind: "EXPENSE" }),
  );
  const other = await organizer("expense-phase3-other@example.com");
  headers["X-Expected-Account-Id"] = (await findAccount(other.token))!.id;
  headers["X-Expected-Wedding-Id"] = other.id;
  expect((await edit(id, tag)).status).toBe(404);
  expect((await list(search)).pagination.totalPaise).toBe("0");
}, 30000);
test("receipt ownership, replay, revision protection and cleanup follow the expense", async () => {
  const endpoint = origin + "/api/v1/expenses";
  const get = (id: string) =>
    receiptFile(new Request(endpoint + "/receipts?id=" + id));
  token = undefined;
  expect((await get("bad")).status).toBe(401);
  const other = await organizer("receipt-other@example.com");
  const wedding = await organizer("receipt-owner@example.com");
  const owner = (await findAccount(token!))!;
  const manager = (await signup({
    name: "Helper",
    email: "receipt-manager@example.com",
    password: "a long test password",
  }))!;
  await User.updateOne(
    { _id: manager.account.id },
    { $set: { weddingId: wedding.id, role: "MANAGER" } },
  );
  const bytes = await sharp({
    create: { width: 80, height: 120, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  const headers = (id: string) => ({
    origin,
    "X-Expected-Account-Id": id,
    "X-Expected-Wedding-Id": wedding.id,
  });
  const upload = (id: string, body = bytes, mime = "image/png") =>
    uploadReceipt(
      new Request(endpoint + "/receipts", {
        method: "POST",
        headers: {
          ...headers(id),
          "Content-Type": mime,
          "X-Receipt-Name": "Venue%20fee.png",
        },
        body: new Uint8Array(body),
      }),
    );
  expect((await upload(owner.id, bytes, "text/plain")).status).toBe(415);
  expect((await upload(owner.id, bytes, "application/pdf")).status).toBe(422);
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.addPage();
  doc.addPage();
  const pdf = Buffer.from(await doc.save());
  expect(
    (await upload(owner.id, pdf.subarray(0, -20), "application/pdf")).status,
  ).toBe(422);
  doc.addJavaScript("test", "void 0");
  expect(
    (await upload(owner.id, Buffer.from(await doc.save()), "application/pdf"))
      .status,
  ).toBe(422);
  expect((await upload(owner.id, bytes, "image/jpeg")).status).toBe(422);
  expect((await upload(owner.id, Buffer.from("broken"))).status).toBe(422);
  token = manager.token;
  expect((await upload(owner.id)).status).toBe(412);
  const first = (await (await upload(manager.account.id)).json()).data.id;
  const usage = async (usedBytes: number, reservedBytes: number) =>
    expect((await Wedding.findById(wedding.id).lean())!.storage).toMatchObject({
      usedBytes,
      reservedBytes,
    });
  await usage(0, bytes.length);
  expect((await get(first)).status).toBe(200);
  token = wedding.token;
  expect((await get(first)).status).toBe(404);
  const [category] = await expenseCategories(wedding.id);
  const key = crypto.randomUUID();
  const save = (id: string, k = key) =>
    saveExpense(
      new Request(endpoint, {
        method: "POST",
        headers: {
          ...headers(id),
          "content-type": "application/json",
          "Idempotency-Key": k,
        },
        body: JSON.stringify({
          receiptMediaId: first,
          title: "Venue",
          paidBy: "Family",
          amountPaise: 1200,
          categoryId: category.id,
          expenseDate: "2027-01-02",
        }),
      }),
    );
  expect((await save(owner.id)).status).toBe(422);
  token = manager.token;
  const result = await save(manager.account.id);
  expect(result.status).toBe(201);
  const { data } = await result.json();
  expect(data.receiptMediaId).toBe(first);
  await usage(bytes.length, 0);
  expect((await save(manager.account.id, crypto.randomUUID())).status).toBe(
    422,
  );
  const patch = (id: string, rev: number, body?: object) =>
    (body ? patchExpense : deleteExpense)(
      new Request(endpoint + "/" + data.id, {
        method: body ? "PATCH" : "DELETE",
        headers: {
          ...headers(id),
          "content-type": "application/json",
          "If-Match": '"expense-' + data.id + "-" + rev + '"',
        },
        body: JSON.stringify(body),
      }),
      { params: Promise.resolve({ id: data.id }) },
    );
  expect(
    (await patch(manager.account.id, 0, { receiptMediaId: null })).status,
  ).toBe(403);
  token = other.token;
  expect((await get(first)).status).toBe(404);
  token = wedding.token;
  const download = await get(first);
  expect(download.headers.get("cache-control")).toContain("no-store");
  expect(Buffer.from(await download.arrayBuffer())).toEqual(bytes);
  expect((await patch(owner.id, 0, { title: "Edited" })).status).toBe(200);
  const replacement = (
    await (await upload(owner.id, pdf, "application/pdf")).json()
  ).data.id;
  expect(
    (await patch(owner.id, 0, { receiptMediaId: replacement })).status,
  ).toBe(412);
  await usage(bytes.length, pdf.length);
  expect((await get(first)).status).toBe(200);
  expect(
    (await patch(owner.id, 1, { receiptMediaId: replacement })).status,
  ).toBe(200);
  expect((await get(first)).status).toBe(404);
  await usage(pdf.length, 0);
  token = manager.token;
  expect((await (await save(manager.account.id)).json()).data).toEqual(data);
  const receiptPdf = await get(replacement);
  expect(receiptPdf.status).toBe(200);
  expect(receiptPdf.headers.get("content-type")).toBe("application/pdf");
  expect(receiptPdf.headers.get("content-disposition")).toContain(
    "Venue%20fee.pdf",
  );
  expect(Buffer.from(await receiptPdf.arrayBuffer())).toEqual(pdf);
  token = wedding.token;
  expect((await patch(owner.id, 2, { receiptMediaId: null })).status).toBe(200);
  expect((await get(replacement)).status).toBe(404);
  await usage(0, 0);
  const last = (await (await upload(owner.id)).json()).data.id;
  expect((await patch(owner.id, 3, { receiptMediaId: last })).status).toBe(200);
  expect((await patch(owner.id, 4)).status).toBe(204);
  await usage(0, 0);
  expect(await ExpenseReceipt.countDocuments({ weddingId: wedding.id })).toBe(
    0,
  );
}, 30000);

async function receiptFixture(email: string) {
  const wedding = await organizer(email);
  const user = (await findAccount(wedding.token))!;
  const endpoint = origin + "/api/v1/expenses/receipts";
  const upload = (body: Buffer, total = body.length, offset = 0, id?: string) =>
    uploadReceipt(
      new Request(endpoint, {
        method: "POST",
        headers: {
          origin,
          "X-Expected-Wedding-Id": wedding.id,
          "X-Expected-Account-Id": user.id,
          "Content-Type": "image/png",
          "X-Receipt-Size": String(total),
          "X-Receipt-Offset": String(offset),
          ...(id ? { "X-Receipt-Id": id } : {}),
        },
        body: new Uint8Array(body),
      }),
    );
  return {
    weddingId: wedding.id,
    upload,
    get: (id: string) => receiptFile(new Request(endpoint + "?id=" + id)),
    usage: async () => (await Wedding.findById(wedding.id).lean())!.storage,
  };
}
test("receipt quota serializes competing reservations and recovers expired space before or after TTL", async () => {
  const { weddingId, upload, usage } =
    await receiptFixture("quota@example.com");
  const png = await sharp({
    create: { width: 16, height: 16, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  await Wedding.updateOne(
    { _id: weddingId },
    {
      $set: {
        "storage.quotaBytes": png.length + 12,
        "storage.usedBytes": 10,
        "storage.reservedBytes": 2,
      },
    },
  );
  expect(
    (await Promise.all([upload(png), upload(png)])).map((r) => r.status).sort(),
  ).toEqual([201, 409]);
  expect(await usage()).toMatchObject({
    usedBytes: 10,
    reservedBytes: 2 + png.length,
  });
  await ExpenseReceipt.updateOne(
    { weddingId },
    { $set: { expiresAt: new Date(0) } },
  );
  await Wedding.updateOne(
    { _id: weddingId },
    { $set: { "storage.nextReceiptExpiry": new Date(0) } },
  );
  await releaseExpiredReceipts();
  expect(await usage()).toMatchObject({ usedBytes: 10, reservedBytes: 2 });
  expect((await upload(png)).status).toBe(201);
  await ExpenseReceipt.deleteMany({ weddingId });
  expect((await upload(png)).status).toBe(201);
}, 30000);
test("older receipts count toward the quota and the first chunk must fit in full", async () => {
  const { weddingId, upload, usage } = await receiptFixture(
    "old-receipts@example.com",
  );
  const user = (await findAccount(token!))!;
  const original = await ExpenseReceipt.create({
    weddingId,
    uploaderId: user.id,
    name: "historic.png",
    mime: "image/png",
    bytes: Buffer.alloc(100),
  });
  await Wedding.updateOne(
    { _id: weddingId },
    { $set: { "storage.quotaBytes": receiptChunkSize + 100 } },
  );
  const chunk = Buffer.alloc(receiptChunkSize);
  const rejected = await upload(chunk, receiptChunkSize + 1);
  expect(rejected.status).toBe(409);
  expect((await rejected.json()).error.code).toBe("STORAGE_QUOTA");
  expect(await usage()).toMatchObject({ usedBytes: 100, reservedBytes: 0 });
  expect(await ExpenseReceipt.countDocuments({ weddingId })).toBe(1);
  expect(
    (await ExpenseReceipt.findOne({ weddingId, _id: original._id }))?.sizeBytes,
  ).toBe(100);
  await Wedding.updateOne(
    { _id: weddingId },
    { $inc: { "storage.quotaBytes": 1 } },
  );
  expect((await upload(chunk, receiptChunkSize + 1)).status).toBe(202);
  expect(await usage()).toMatchObject({
    usedBytes: 100,
    reservedBytes: receiptChunkSize + 1,
  });
}, 30000);
test("large receipt chunks reserve once, stay private until complete and stream byte-for-byte", async () => {
  const { upload, get, usage } = await receiptFixture("chunks@example.com");
  const png = await sharp({
    create: { width: 1600, height: 1200, channels: 3, background: "white" },
  })
    .png({ compressionLevel: 0 })
    .toBuffer();
  const bytes = Buffer.concat([png, Buffer.alloc(receiptLimit - png.length)]);
  const size = receiptChunkSize;
  expect(size).toBeLessThan(4500000);
  expect((await upload(bytes.subarray(0, size), receiptLimit + 1)).status).toBe(
    413,
  );
  expect((await upload(bytes.subarray(0, size + 1))).status).toBe(413);
  const first = await upload(bytes.subarray(0, size), bytes.length);
  expect(first.status).toBe(202);
  const {
    data: { id },
  } = await first.json();
  expect(await usage()).toMatchObject({ reservedBytes: bytes.length });
  expect((await get(id)).status).toBe(404);
  const middle = () =>
    upload(bytes.subarray(size, 2 * size), bytes.length, size, id);
  expect((await middle()).status).toBe(202);
  expect((await middle()).status).toBe(422);
  expect(
    (await upload(bytes.subarray(2 * size), bytes.length, 2 * size, id)).status,
  ).toBe(201);
  const response = await get(id);
  expect(response.status).toBe(200);
  expect(response.headers.has("content-length")).toBe(false);
  const reader = response.body!.getReader();
  let offset = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    expect(value.length).toBeLessThan(size);
    expect(bytes.subarray(offset, offset + value.length).equals(value)).toBe(
      true,
    );
    offset += value.length;
  }
  expect(offset).toBe(bytes.length);
  const invalid = await upload(Buffer.alloc(size), size + 1);
  expect(
    (
      await upload(
        Buffer.alloc(1),
        size + 1,
        size,
        (await invalid.json()).data.id,
      )
    ).status,
  ).toBe(422);
  expect(await usage()).toMatchObject({ reservedBytes: bytes.length });
}, 30000);
