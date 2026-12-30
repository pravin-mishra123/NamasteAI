import "server-only";
import { currentAccount, validOrigin } from "@/server/auth/session";
import { currentWedding } from "@/server/modules/wedding/workspace";
import { organizerLimit } from "@/server/security/auth-limit";
import { responses } from "@/server/http/json";
export async function taskAccess(
  request: Request,
  fail: ReturnType<typeof responses>["fail"],
) {
  if (request.method !== "GET" && !validOrigin(request))
    return fail(403, "FORBIDDEN", "Invalid origin.");
  const user = await currentAccount();
  if (!user) return fail(401, "INVALID_SESSION", "Sign in to continue.");
  const retry = await organizerLimit(user.id);
  if (retry) {
    const res = fail(
      429,
      "RATE_LIMITED",
      "Too many requests. Please try again later.",
    );
    res.headers.set("Retry-After", String(retry));
    return res;
  }
  const wedding = await currentWedding(user);
  if (!wedding) return fail(403, "FORBIDDEN", "Wedding required.");
  if (request.method !== "GET") {
    const accountId = request.headers.get("X-Expected-Account-Id");
    const weddingId = request.headers.get("X-Expected-Wedding-Id");
    if (!accountId || !weddingId)
      return fail(
        428,
        "PRECONDITION_REQUIRED",
        "Reopen the task form before saving.",
      );
    if (accountId !== user.id || weddingId !== wedding.id)
      return fail(
        412,
        "PRECONDITION_FAILED",
        "Your account or wedding has changed.",
      );
  }
  return { user, wedding };
}
