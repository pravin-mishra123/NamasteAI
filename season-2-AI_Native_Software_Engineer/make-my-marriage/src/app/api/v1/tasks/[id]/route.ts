import { organizerAccess } from "@/server/http/organizer-access";
import { responses, readJson } from "@/server/http/json";
import {
  taskPatch,
  taskTag,
  unavailable,
  type TaskPatch,
} from "@/lib/contracts/tasks";
import { readTask, changeTask } from "@/server/modules/tasks/service";
async function handle(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { ok, fail, noContent } = responses();
  const missing = () =>
    fail(404, "NOT_FOUND", "This task is no longer available.");
  function tagged(data: { id: string; revision: number }) {
    const response = ok(data);
    response.headers.set("ETag", taskTag(data.id, data.revision));
    return response;
  }
  try {
    const access = await organizerAccess(request, fail);
    if (access instanceof Response) return access;
    const { user, wedding } = access;
    const { id } = await params;
    if (!/^[a-f0-9]{24}$/.test(id)) return missing();
    if (request.method === "GET") {
      const task = await readTask(wedding, id);
      return task ? tagged(task) : missing();
    }
    const tag = request.headers.get("If-Match");
    if (!tag)
      return fail(
        428,
        "PRECONDITION_REQUIRED",
        "Reload the latest task first.",
      );
    let patch: TaskPatch | null = null;
    if (request.method === "PATCH") {
      if (
        !/^application\/json(?:;|$)/i.test(
          request.headers.get("content-type") ?? "",
        )
      )
        return fail(415, "UNSUPPORTED_MEDIA_TYPE", "Send JSON.");
      const body = await readJson(request);
      if (body.status !== 200)
        return fail(body.status, "INVALID_BODY", "Invalid request.");
      const parsed = taskPatch.safeParse(body.value);
      if (!parsed.success)
        return fail(400, "VALIDATION_ERROR", "Check your task details.");
      patch = parsed.data;
    }
    const result = await changeTask(user, wedding, id, tag, patch);
    if (result === "missing") return missing();
    if (result === "denied")
      return fail(403, "FORBIDDEN", "Wedding access changed.");
    if (result === "stale")
      return fail(
        412,
        "TASK_CHANGED",
        "Another organizer has changed this task.",
      );
    if (result === "locked")
      return fail(409, "TASK_COMPLETED", "Reopen this task before editing.");
    if (typeof result === "string")
      return fail(422, "SELECTION_UNAVAILABLE", unavailable[result], [
        { field: result, message: unavailable[result] },
      ]);
    return patch ? tagged(result) : noContent();
  } catch {
    return fail(
      503,
      "UNAVAILABLE",
      "The task service is unavailable. Please try again.",
    );
  }
}
export { handle as GET, handle as PATCH, handle as DELETE };
