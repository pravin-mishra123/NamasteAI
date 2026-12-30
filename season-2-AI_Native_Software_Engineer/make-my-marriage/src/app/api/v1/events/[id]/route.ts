import { currentAccount, validOrigin } from "@/server/auth/session";
import { currentWedding } from "@/server/modules/wedding/workspace";
import {
  changeEvent,
  findEvent,
  validEventId,
} from "@/server/modules/events/manage";
import { eventPatch } from "@/lib/contracts/events";
import { responses, readJson } from "@/server/http/json";

async function handle(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { ok, fail, noContent } = responses();
  const missing = () => fail(404, "NOT_FOUND", "Event not found.");
  try {
    if (request.method !== "GET" && !validOrigin(request))
      return fail(403, "FORBIDDEN", "Invalid request origin.");
    const user = await currentAccount();
    if (!user) return fail(401, "INVALID_SESSION", "Sign in to continue.");
    const wedding = await currentWedding(user);
    if (!wedding)
      return fail(403, "FORBIDDEN", "An active wedding is required.");
    const { id } = await context.params;
    if (!validEventId(id)) return missing();
    if (request.method === "GET") {
      const event = await findEvent(wedding, id);
      return event ? ok(event) : missing();
    }
    const tag = request.headers.get("if-match");
    if (!tag)
      return fail(
        428,
        "PRECONDITION_REQUIRED",
        "Load the event before changing it.",
      );
    let patch = null;
    if (request.method === "PATCH") {
      if (
        !/^application\/json(?:;|$)/i.test(
          request.headers.get("content-type") ?? "",
        )
      )
        return fail(415, "UNSUPPORTED_MEDIA_TYPE", "Send JSON.");
      const body = await readJson(request);
      if (body.status !== 200)
        return fail(body.status, "INVALID_BODY", "Invalid request body.");
      const result = eventPatch.safeParse(body.value);
      if (!result.success)
        return fail(400, "VALIDATION_ERROR", "Check the event details.");
      patch = result.data;
    } else if (request.method !== "DELETE")
      return fail(405, "METHOD_NOT_ALLOWED", "Unsupported action.");
    const result = await changeEvent(wedding, id, tag, patch);
    switch (result.kind) {
      case "cover":
        return fail(
          422,
          "COVER_UNAVAILABLE",
          "Upload the cover again or remove it.",
        );
      case "unavailable":
        return fail(
          422,
          "COORDINATOR_UNAVAILABLE",
          "Choose an active organizer from this wedding.",
        );
      case "missing":
        return missing();
      case "stale":
        return fail(
          412,
          "EVENT_CHANGED",
          "The wedding or event changed. Reload the latest details before continuing.",
        );
      case "locked":
        return fail(
          409,
          "EVENT_STATE_CONFLICT",
          "This action is unavailable for the event’s current status. Reload the event to see the available actions.",
        );
      case "invalid":
        return fail(
          422,
          "VALIDATION_ERROR",
          "End time must be after start time.",
        );
      case "linked":
        return fail(
          409,
          "EVENT_LINKED",
          "This event has linked records.",
          result.links,
        );
      case "deleted":
        return noContent();
      case "saved":
        return ok(result.event);
    }
  } catch {
    return fail(
      503,
      "PROVIDER_UNAVAILABLE",
      "The events service is temporarily unavailable. Please try again.",
    );
  }
}
export { handle as GET, handle as PATCH, handle as DELETE };
