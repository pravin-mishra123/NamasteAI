import { currentAccount, validOrigin } from "@/server/auth/session";
import { currentWedding } from "@/server/modules/wedding/workspace";
import { organizerLimit } from "@/server/security/auth-limit";
import { responses, readJson } from "@/server/http/json";
import { taskQuery, taskCreate, unavailable } from "@/lib/contracts/tasks";
import { listTasks, createTask } from "@/server/modules/tasks/service";
async function handle(request: Request) {
  const { ok, fail, list } = responses();
  try {
    if (request.method === "POST" && !validOrigin(request))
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
    if (request.method === "GET") {
      const query = taskQuery.safeParse(
        Object.fromEntries(new URL(request.url).searchParams),
      );
      if (!query.success)
        return fail(400, "VALIDATION_ERROR", "Invalid pagination.");
      const result = await listTasks(wedding, query.data);
      return list(result.data, result.pagination);
    }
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
    const key = request.headers.get("idempotency-key");
    if (!key || !/^[-_a-zA-Z0-9]{1,128}$/.test(key))
      return fail(
        400,
        "VALIDATION_ERROR",
        "A valid Idempotency-Key is required.",
      );
    if (
      !/^application\/json(?:;|$)/i.test(
        request.headers.get("content-type") ?? "",
      )
    )
      return fail(415, "UNSUPPORTED_MEDIA_TYPE", "Send JSON.");
    const body = await readJson(request);
    if (body.status !== 200)
      return fail(body.status, "INVALID_BODY", "Invalid request.");
    const parsed = taskCreate.safeParse(body.value);
    if (!parsed.success)
      return fail(400, "VALIDATION_ERROR", "Check your task details.");
    const result = await createTask(user, wedding, parsed.data, key);
    if (result === "denied")
      return fail(403, "FORBIDDEN", "Wedding access changed.");
    if (result === "conflict")
      return fail(
        409,
        "IDEMPOTENCY_CONFLICT",
        "Check your task list before trying again.",
      );
    if (typeof result === "string")
      return fail(422, "SELECTION_UNAVAILABLE", unavailable[result], [
        { field: result, message: unavailable[result] },
      ]);
    return ok(result, 201);
  } catch {
    return fail(
      503,
      "UNAVAILABLE",
      "The task service is unavailable. Please try again.",
    );
  }
}
export { handle as POST, handle as GET };
