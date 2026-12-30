import { currentAccount, validOrigin } from "@/server/auth/session";
import { currentWedding } from "@/server/modules/wedding/workspace";
import { listEvents, createEvent } from "@/server/modules/events/schedule";
import { eventCreate, eventQuery } from "@/lib/contracts/events";
import { readJson, responses } from "@/server/http/json";

async function handle(request: Request) {
  const { ok, fail, list } = responses();
  try {
    const writing = request.method === "POST";
    if (writing && !validOrigin(request))
      return fail(403, "FORBIDDEN", "Invalid request origin.");
    const user = await currentAccount();
    if (!user) return fail(401, "INVALID_SESSION", "Sign in to continue.");
    const wedding = await currentWedding(user);
    if (!wedding)
      return fail(403, "FORBIDDEN", "An active wedding is required.");
    if (!writing) {
      const params = eventQuery.safeParse(
        Object.fromEntries(new URL(request.url).searchParams),
      );
      if (!params.success)
        return fail(400, "VALIDATION_ERROR", "Invalid pagination.");
      const result = await listEvents(wedding, params.data);
      return list(result.data, result.pagination);
    }
    if (
      !/^application\/json(?:;|$)/i.test(
        request.headers.get("content-type") ?? "",
      )
    )
      return fail(415, "UNSUPPORTED_MEDIA_TYPE", "Send JSON.");
    const body = await readJson(request);
    if (body.status !== 200)
      return fail(body.status, "INVALID_BODY", "Invalid request body.");
    const parsed = eventCreate.safeParse(body.value);
    if (!parsed.success)
      return fail(
        400,
        "VALIDATION_ERROR",
        "Check the event details.",
        parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      );
    const tag = request.headers.get("if-match");
    if (!tag)
      return fail(
        428,
        "PRECONDITION_REQUIRED",
        "Load the wedding before adding an event.",
      );
    const key = request.headers.get("idempotency-key");
    if (!key || !/^[-_a-zA-Z0-9]{1,128}$/.test(key))
      return fail(
        400,
        "VALIDATION_ERROR",
        "A valid Idempotency-Key is required.",
      );
    const result = await createEvent(user, wedding, parsed.data, key, tag);
    if (result === "cover")
      return fail(
        422,
        "COVER_UNAVAILABLE",
        "Upload the cover again or remove it.",
      );
    if (result === "unavailable")
      return fail(
        422,
        "COORDINATOR_UNAVAILABLE",
        "Choose an active organizer from this wedding.",
      );
    if (result === "stale")
      return fail(
        412,
        "WEDDING_CHANGED",
        "Review the wedding time zone before saving.",
      );
    if (result === "conflict")
      return fail(
        409,
        "IDEMPOTENCY_CONFLICT",
        "This submission key has already been used for a different request.",
      );
    return ok(result, 201);
  } catch {
    return fail(
      503,
      "PROVIDER_UNAVAILABLE",
      "The events service is temporarily unavailable. Please try again.",
    );
  }
}
export { handle as GET, handle as POST };
