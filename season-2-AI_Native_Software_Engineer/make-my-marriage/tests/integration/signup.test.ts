import { NextRequest } from "next/server";
import { POST as login } from "@/app/api/v1/auth/login/route";
import { POST as logout } from "@/app/api/v1/auth/logout/route";
import { beforeAll, afterAll, expect, test, vi } from "vitest";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { verify } from "argon2";
import { POST } from "@/app/api/v1/auth/signup/route";
import { User, Session } from "@/server/modules/auth/models";
import { findAccount } from "@/server/auth/session";
import { connectDatabase } from "@/server/database/connection";
import { RateLimit } from "@/server/security/rate-limit-model";
import { authLimit } from "@/server/security/auth-limit";
vi.mock("server-only", () => ({}));
const origin = "http://localhost:3000";
let db: MongoMemoryReplSet;
let startupModel: mongoose.Model<{ name: string }>;
beforeAll(async () => {
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  vi.stubEnv("MONGODB_URI", db.getUri("unused"));
  vi.stubEnv("DB_NAME", "test_signup");
  vi.stubEnv("APP_URL", origin);
  vi.stubEnv("SESSION_SECRET", crypto.randomUUID());
  vi.stubEnv("VERCEL", "1");
  const opening = connectDatabase();
  // A second route can register a model while the first opens the pool.
  startupModel = mongoose.model(
    "SignupStartup",
    new mongoose.Schema<{ name: string }>({ name: String }),
  );
  await opening;
}, 120000);
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
  vi.unstubAllEnvs();
}, 30000);
const password = "my long test passphrase";
test("models registered during connection startup can initialize on every request", async () => {
  await startupModel.init();
  await startupModel.init();
  expect(await startupModel.countDocuments()).toBe(0);
});
test("a missed heartbeat does not replace the transaction client", async () => {
  const client = mongoose.connection.getClient();
  const state = vi
    .spyOn(mongoose.connection, "readyState", "get")
    .mockReturnValue(0);
  try {
    await Promise.all([connectDatabase(), connectDatabase()]);
    expect(mongoose.connection.getClient()).toBe(client);
  } finally {
    state.mockRestore();
  }
});
function request(email: string) {
  return POST(
    new Request(origin + "/api/v1/auth/signup", {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Aarav", email, password }),
    }),
  );
}
test("concurrent signup creates one account and one revocable session", async () => {
  const results = await Promise.all([
    request("Aarav@example.com"),
    request(" aarav@example.com "),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  expect(mongoose.connection.name).toBe("test_signup");
  const response = results.find((r) => r.status === 201)!;
  const cookie = response.cookies.get("mmm_session")!;
  expect(cookie).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
  });
  const user = await User.findOne().select("+passwordHash").orFail();
  expect(await verify(user.passwordHash, password)).toBe(true);
  expect(await Session.countDocuments()).toBe(1);
  expect(await User.countDocuments()).toBe(1);
  const data = {
    id: user.id,
    name: "Aarav",
    email: "aarav@example.com",
    role: null,
    weddingId: null,
  };
  expect(await response.json()).toEqual({ success: true, data });
  expect(await findAccount(cookie.value)).toEqual(data);
  await Session.updateOne({}, { revokedAt: new Date() });
  expect(await findAccount(cookie.value)).toBeNull();
  await Session.updateOne(
    {},
    { $unset: { revokedAt: 1 }, expiresAt: new Date(0) },
  );
  expect(await findAccount(cookie.value)).toBeNull();
}, 20000);
test("only five concurrent attempts are allowed in one IP window", async () => {
  await RateLimit.deleteMany({});
  const response = await Promise.all(
    Array.from({ length: 7 }, (_, i) => request("person" + i + "@example.com")),
  );
  expect(response.filter((r) => r.status === 201)).toHaveLength(5);
  expect(
    response.filter((r) => r.status === 429 && r.headers.has("Retry-After")),
  ).toHaveLength(2);
}, 20000);
test("blocked IPs do not consume email attempts and email limits span IPs", async () => {
  const attempt = (ip: string, email: string) =>
    authLimit(new Headers({ "x-vercel-forwarded-for": ip }), email);
  const email = "shared@example.com";
  const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now());
  try {
    for (let i = 0; i < 10; i++) {
      expect(await attempt("192.0.2.1", "other@example.com")).toBe(0);
    }
    expect(await attempt("192.0.2.1", email)).toBeGreaterThan(0);
    for (let i = 0; i < 10; i++) {
      expect(await attempt("192.0.2.2", email)).toBe(0);
    }
    expect(await attempt("192.0.2.3", email)).toBeGreaterThan(0);
  } finally {
    clock.mockRestore();
  }
});
test("failed session insertion preserves the previous login", async () => {
  await RateLimit.deleteMany({});
  const email = "rollback@example.com";
  const signup = await request(email);
  const token = signup.cookies.get("mmm_session")!.value;
  const insert = vi
    .spyOn(Session.collection, "insertOne")
    .mockRejectedValueOnce(new Error("Session insert failed"));
  try {
    const result = await login(
      new NextRequest(origin + "/api/v1/auth/login", {
        method: "POST",
        headers: {
          origin,
          "content-type": "application/json",
          cookie: "mmm_session=" + token,
        },
        body: JSON.stringify({ email, password }),
      }),
    );
    expect(insert).toHaveBeenCalledOnce();
    expect(result.status).toBe(503);
    expect((await findAccount(token))?.email).toBe(email);
  } finally {
    insert.mockRestore();
  }
}, 20000);
test("login rotates sessions, rejects invalid credentials and supports logout", async () => {
  await RateLimit.deleteMany({});
  const email = "test-login@example.com";
  const signup = await request(email);
  const first = signup.cookies.get("mmm_session")!.value;
  const headers = {
    origin,
    "content-type": "application/json",
    cookie: "mmm_session=" + first + "; mmm-sidebar=collapsed",
  };
  const signIn = (address: string, pass: string) =>
    login(
      new NextRequest(origin + "/api/v1/auth/login", {
        method: "POST",
        headers,
        body: JSON.stringify({ email: address, password: pass }),
      }),
    );
  const wrong = await signIn(email, "incorrect");
  const unknown = await signIn("missing@example.com", password);
  expect(wrong.status).toBe(401);
  expect(wrong.cookies.has("mmm-sidebar")).toBe(false);
  expect(unknown.status).toBe(401);
  expect((await wrong.json()).error.message).toEqual(
    (await unknown.json()).error.message,
  );
  const result = await signIn(email.toUpperCase(), password);
  expect(result.status).toBe(200);
  expect(result.cookies.get("mmm-sidebar")).toMatchObject({
    path: "/",
    expires: new Date(0),
  });
  const token = result.cookies.get("mmm_session")!.value;
  expect(token).not.toBe(first);
  expect(await findAccount(first)).toBeNull();
  expect((await findAccount(token))?.email).toBe(email);
  const out = await logout(
    new NextRequest(origin + "/api/v1/auth/logout", {
      method: "POST",
      headers: { origin, cookie: "mmm_session=" + token },
    }),
  );
  expect(out.status).toBe(204);
  expect(await findAccount(token)).toBeNull();
}, 20000);
