import { z } from "zod";
import { starterIds } from "@/lib/contracts/starter";
import { organizerAccess } from "@/server/http/organizer-access";
import { responses, readJson } from "@/server/http/json";
import { importStarter } from "@/server/modules/tasks/starter";

const input = z.strictObject({
  ids: z
    .array(z.string().refine((id) => starterIds.includes(id)))
    .min(1)
    .max(starterIds.length)
    .refine((ids) => new Set(ids).size === ids.length),
});
export async function POST(request: Request) {
  const { ok, fail } = responses();
  try {
    const access = await organizerAccess(request, fail);
    if (access instanceof Response) return access;
    const key = z.uuid().safeParse(request.headers.get("idempotency-key"));
    if (!key.success)
      return fail(
        400,
        "VALIDATION_ERROR",
        "A UUID Idempotency-Key is required.",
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
    const parsed = input.safeParse(body.value);
    if (!parsed.success)
      return fail(400, "VALIDATION_ERROR", "Select valid suggestions.");
    const result = await importStarter(
      access.user,
      access.wedding.id,
      parsed.data.ids,
      key.data,
    );
    if (result === "denied")
      return fail(403, "FORBIDDEN", "Wedding access changed.");
    if (result === "conflict")
      return fail(409, "IDEMPOTENCY_CONFLICT", "Review your selection again.");
    return ok(result);
  } catch {
    return fail(
      503,
      "UNAVAILABLE",
      "We couldn’t add your tasks. Please try again.",
    );
  }
}
