import { expect, test, vi } from "vitest";
import { loginSchema, signupSchema } from "@/lib/contracts/auth";
import { POST } from "@/app/api/v1/auth/signup/route";
vi.mock("server-only", () => ({}));
const valid = {
  name: "  Priya  ",
  email: " PRIYA@Example.com ",
  password: " a long passphrase ",
};
test("normalizes names and email but preserves passwords", () => {
  expect(signupSchema.parse(valid)).toEqual({
    name: "Priya",
    email: "priya@example.com",
    password: valid.password,
  });
  expect(
    signupSchema.safeParse({ ...valid, password: "🌷".repeat(15) }).success,
  ).toBe(true);
});
test("login and signup use the same readable password limit", () => {
  for (const schema of [loginSchema, signupSchema]) {
    const fields = schema === signupSchema ? valid : { email: valid.email };
    expect(
      schema.safeParse({ ...fields, password: "🌷".repeat(128) }).success,
    ).toBe(true);
    const result = schema.safeParse({ ...fields, password: "a".repeat(129) });
    expect(result.error?.issues[0].message).toBe(
      "Your password must be 128 characters or fewer.",
    );
  }
});
test.each([
  { name: " " },
  { email: "no-at" },
  { role: "ADMIN" },
  { weddingId: null },
  { password: "🌷".repeat(14) },
  { password: "a".repeat(129) },
])("rejects invalid input %j", (fields) => {
  expect(signupSchema.safeParse({ ...valid, ...fields }).success).toBe(false);
});
test("rejects unsafe requests before account creation", async () => {
  const origin = "https://example.com";
  vi.stubEnv("APP_URL", origin);
  try {
    for (const [source, type, body, status] of [
      ["https://other.example", "application/json", "{}", 403],
      [origin, "text/plain", "{}", 415],
      [origin, "application/json", "{", 400],
      [
        origin,
        "application/json",
        JSON.stringify({ ...valid, role: "ADMIN" }),
        400,
      ],
      [origin, "application/json", "x".repeat(262145), 413],
    ] as const) {
      const response = await POST(
        new Request(origin, {
          method: "POST",
          headers: { origin: source, "Content-Type": type },
          body,
        }),
      );
      expect(response.status).toBe(status);
      expect((await response.json()).error.requestId).toBe(
        response.headers.get("X-Request-Id"),
      );
    }
  } finally {
    vi.unstubAllEnvs();
  }
});
