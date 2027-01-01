import "server-only";
import { invitationToken } from "@/lib/contracts/join";
import { login } from "@/server/modules/auth/login";
import { loginSchema, signupSchema } from "@/lib/contracts/auth";
import {
  cookieName,
  sessionCookieOptions,
  validOrigin,
} from "@/server/auth/session";
import { readJson, responses } from "@/server/http/json";
import { signup } from "@/server/modules/auth/signup";
import { authLimit } from "@/server/security/auth-limit";

export async function authenticate(
  request: Request,
  mode: "login" | "signup",
  previousToken?: string,
) {
  const { ok, fail, unavailable } = responses();
  let stage = "validation";
  try {
    if (!validOrigin(request)) return fail(403, "FORBIDDEN", "Invalid origin.");
    if (
      request.headers
        .get("content-type")
        ?.split(";")[0]
        .trim()
        .toLowerCase() !== "application/json"
    )
      return fail(415, "UNSUPPORTED_MEDIA_TYPE", "Expected JSON.");
    const body = await readJson(request);
    if (body.status === 413)
      return fail(413, "PAYLOAD_TOO_LARGE", "Request too large.");
    if (body.status === 400)
      return fail(400, "VALIDATION_ERROR", "Invalid JSON.");
    const parsed =
      mode === "login"
        ? loginSchema
            .transform((input) => ({ action: "login" as const, input }))
            .safeParse(body.value)
        : signupSchema
            .extend({ invitationToken: invitationToken.optional() })
            .transform((input) => ({ action: "signup" as const, input }))
            .safeParse(body.value);
    if (!parsed.success)
      return fail(
        400,
        "VALIDATION_ERROR",
        "Invalid account details.",
        parsed.error.issues.map((issue) => ({
          field: String(issue.path[0] ?? "body"),
          message:
            issue.code === "unrecognized_keys"
              ? "Unexpected fields."
              : issue.message,
        })),
      );
    stage = "rate-limit";
    const retry = await authLimit(
      request.headers,
      mode === "login" ? parsed.data.input.email : undefined,
    );
    if (retry) {
      const response = fail(
        429,
        "RATE_LIMITED",
        "Too many attempts. Please try again later.",
      );
      response.headers.set("Retry-After", String(retry));
      return response;
    }
    stage = "account";
    const result =
      parsed.data.action === "signup"
        ? await signup(parsed.data.input)
        : await login(parsed.data.input, previousToken);
    if (!result && mode === "login")
      return fail(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
    if (!result)
      return fail(
        409,
        "ACCOUNT_EXISTS",
        "An account with this email already exists.",
      );
    const response = ok(result.account, mode === "login" ? 200 : 201);
    response.cookies.set(cookieName, result.token, {
      ...sessionCookieOptions,
      expires: result.expiresAt,
    });
    response.cookies.delete("mmm-sidebar");
    return response;
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      // Avoid logging credentials, identifiers or database error messages.
      console.error(
        "Account request failed",
        mode,
        stage,
        error instanceof Error ? error.name : "unknown",
      );
    }
    return unavailable();
  }
}
