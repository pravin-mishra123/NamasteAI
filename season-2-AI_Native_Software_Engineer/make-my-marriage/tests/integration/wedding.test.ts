import { beforeAll, afterAll, expect, test, vi } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { GET, POST, PATCH } from "@/app/api/v1/wedding/route";
import { signup } from "@/server/modules/auth/signup";
import { findAccount } from "@/server/auth/session";
import { Category, Website, Wedding } from "@/server/modules/wedding/models";
vi.mock("server-only", () => ({}));
function edit(tag: string, body: unknown, source = origin) {
  return PATCH(
    new Request(origin + "/api/v1/wedding", {
      method: "PATCH",
      headers: {
        origin: source,
        "content-type": "application/json",
        "if-match": tag,
      },
      body: JSON.stringify(body),
    }),
  );
}
let token: string | undefined;
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: token }) }),
}));
const origin = "http://localhost:3000";
let db: MongoMemoryReplSet;
beforeAll(async () => {
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  vi.stubEnv("MONGODB_URI", db.getUri());
  vi.stubEnv("DB_NAME", "test_wedding");
  vi.stubEnv("APP_URL", origin);
}, 120000);
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
  vi.unstubAllEnvs();
}, 30000);
async function register(email: string) {
  const result = await signup({
    name: "Aarav",
    email,
    password: "a long test password",
  });
  token = result!.token;
  return token;
}
function create(extra = {}, source = origin) {
  return POST(
    new Request(origin + "/api/v1/wedding", {
      method: "POST",
      headers: { origin: source, "content-type": "application/json" },
      body: JSON.stringify({
        name: "Wedding",
        brideName: "Meera",
        groomName: "Aarav",
        weddingDate: "2028-11-14",
        location: { country: "IN", state: "Delhi", city: "Delhi" },
        ...extra,
      }),
    }),
  );
}
test("creation is atomic, scoped to the active account and safe to retry", async () => {
  expect((await GET()).status).toBe(401);
  expect((await create()).status).toBe(401);
  expect((await edit("x", { name: "No" })).status).toBe(401);
  const first = await register("first@example.com");
  expect((await GET()).status).toBe(403);
  expect((await create({}, "https://other.example")).status).toBe(403);
  expect((await create({ creatorId: "fake" })).status).toBe(400);
  const results = await Promise.all([create(), create()]);
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  const { data } = await (await GET()).json();
  expect(data).toEqual(
    (await results.find((r) => r.status === 201)!.json()).data,
  );
  expect(await findAccount(first)).toMatchObject({
    role: "ADMIN",
    weddingId: data.id,
  });
  expect(await Website.findOne({ weddingId: data.id })).toMatchObject({
    status: "DRAFT",
    visibility: "UNLISTED",
  });
  expect(
    (await Category.distinct("kind", { weddingId: data.id })).sort(),
  ).toEqual(["EXPENSE", "TASK", "VENDOR"]);
  await register("second@example.com");
  expect((await GET()).status).toBe(403);
  expect((await edit("x", { name: "No" })).status).toBe(403);
  const fail = vi
    .spyOn(Category, "insertMany")
    .mockRejectedValueOnce(new Error("rollback"));
  try {
    expect((await create({ brideName: "Other" })).status).toBe(503);
  } finally {
    fail.mockRestore();
  }
  expect(await Wedding.countDocuments()).toBe(1);
  expect(await Website.countDocuments()).toBe(1);
  expect((await findAccount(token))?.weddingId).toBeNull();
  const details = {
    description: "An evening celebration",
    location: { city: "London, UK" },
    timezone: "Europe/London",
  };
  expect((await create({ ...details, name: " " })).status).toBe(201);
  expect((await (await GET()).json()).data).toMatchObject({
    ...details,
    name: "Meera & Aarav",
  });
  expect((await (await GET()).json()).data.id).not.toBe(data.id);
  expect(await Website.distinct("slug")).toHaveLength(2);
  const tag = '"' + data.id + '-0"';
  expect((await edit(tag, { name: "other" })).status).toBe(412);
  token = first;
  expect((await (await GET()).json()).data).toEqual(data);
  const slug = (await Website.findOne({ weddingId: data.id }))!.slug;
  expect((await edit(tag, { creatorId: "other" })).status).toBe(400);
  expect((await edit(tag, { weddingDate: "2027-02-29" })).status).toBe(400);
  expect(
    (await edit(tag, { name: "No" }, "https://other.example")).status,
  ).toBe(403);
  const changes = {
    name: "New title",
    weddingDate: "2029-10-01",
    description: "Welcome",
    location: { city: "Pune", venueName: "Garden" },
  };
  const edits = await Promise.all([edit(tag, changes), edit(tag, changes)]);
  expect(edits.map((r) => r.status).sort()).toEqual([200, 412]);
  const saved = (await (await GET()).json()).data;
  expect(saved).toMatchObject({
    ...changes,
    revision: 1,
    timezone: data.timezone,
  });
  expect((await Website.findOne({ weddingId: data.id }))!.slug).toBe(slug);
  expect((await edit('"' + data.id + '-1"', { description: "" })).status).toBe(
    200,
  );
  expect((await (await GET()).json()).data.description).toBeUndefined();
}, 40000);

test("editing a stored location preserves metadata and returns the written revision without a second read", async () => {
  await register("locations@example.com");
  const { data } = await (await create()).json();
  const _id = new mongoose.Types.ObjectId(data.id);
  const location = {
    city: "Paris",
    country: "FR",
    state: "Île-de-France",
    postalCode: "75001",
    addressLine1: "1 Rue de Rivoli",
    mapsUrl: "https://example.com/map",
    geo: { type: "Point", coordinates: [2.35, 48.86] },
  };
  await Wedding.collection.updateOne(
    { _id },
    { $set: { location: { ...location, internalNote: "private" } } },
  );
  const loaded = await GET();
  expect(loaded.status).toBe(200);
  expect((await loaded.json()).data.location).toEqual(location);
  const tag = '"' + data.id + '-0"';
  expect(
    (await edit(tag, { location: { internalNote: "changed" } })).status,
  ).toBe(400);
  const reads = vi.spyOn(Wedding, "findOne");
  try {
    const result = await edit(tag, {
      location: { city: "Versailles", state: null },
    });
    expect(result.status).toBe(200);
    const updated = (await result.json()).data;
    expect(updated.revision).toBe(1);
    expect(updated.location).toEqual({
      ...location,
      city: "Versailles",
      state: undefined,
    });
    expect(updated.location).not.toHaveProperty("state");
    expect(reads).not.toHaveBeenCalled();
    expect((await Wedding.collection.findOne({ _id }))?.location).toEqual({
      ...updated.location,
      internalNote: "private",
    });
  } finally {
    reads.mockRestore();
  }
}, 20000);
