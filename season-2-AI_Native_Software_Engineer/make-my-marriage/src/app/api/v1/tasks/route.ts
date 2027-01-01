import { organizerAccess } from "@/server/http/organizer-access";
import { responses, readJson } from "@/server/http/json";
import { taskQuery, taskCreate, unavailable } from "@/lib/contracts/tasks";
import { listTasks, createTask } from "@/server/modules/tasks/service";
async function handle(request: Request) {
  const { ok, fail, list } = responses();
  try {
    const access = await organizerAccess(request, fail);
    if (access instanceof Response) return access;
    const { user, wedding } = access;
    if (request.method === "GET") {
      const query = taskQuery.safeParse(
        Object.fromEntries(new URL(request.url).searchParams),
      );
      if (!query.success)
        return fail(400, "VALIDATION_ERROR", "Invalid search or filters.");
      const result = await listTasks(wedding, query.data, user.id);
      return list(result.data, result.pagination);
    }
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
