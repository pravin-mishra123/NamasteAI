import { currentAccount, validOrigin } from "@/server/auth/session";
import { responses, readJson } from "@/server/http/json";
import { weddingSchema, weddingPatch } from "@/lib/contracts/wedding";
import {
  currentWedding,
  createWedding,
  editWedding,
} from "@/server/modules/wedding/workspace";

export async function GET() {
  const { ok, fail, unavailable } = responses();
  try {
    const user = await currentAccount();
    if (!user) return fail(401, "INVALID_SESSION", "Sign in to continue.");
    if (!user.weddingId || !user.role)
      return fail(403, "FORBIDDEN", "Wedding membership required.");
    const wedding = await currentWedding(user);
    return wedding ? ok(wedding) : fail(404, "NOT_FOUND", "Wedding not found.");
  } catch {
    return unavailable();
  }
}
export function POST(request: Request) {
  return writeWedding(request, false);
}
export function PATCH(request: Request) {
  return writeWedding(request, true);
}
async function writeWedding(request: Request, editing: boolean) {
  const { ok, fail, unavailable } = responses();
  try {
    if (!validOrigin(request))
      return fail(403, "FORBIDDEN", "Invalid request origin.");
    const user = await currentAccount();
    if (!user) return fail(401, "INVALID_SESSION", "Sign in to continue.");
    if (
      !/^application\/json(?:;|$)/i.test(
        request.headers.get("content-type") ?? "",
      )
    )
      return fail(415, "UNSUPPORTED_MEDIA_TYPE", "Send JSON.");
    const body = await readJson(request);
    if (body.status !== 200)
      return fail(body.status, "INVALID_BODY", "Invalid request body.");
    if (editing) {
      if (!user.weddingId || !user.role)
        return fail(403, "FORBIDDEN", "Wedding membership required.");
      const tag = request.headers.get("if-match");
      if (!tag)
        return fail(
          428,
          "PRECONDITION_REQUIRED",
          "Load the wedding before editing.",
        );
      const patch = weddingPatch.safeParse(body.value);
      if (!patch.success)
        return fail(
          400,
          "VALIDATION_ERROR",
          "Check the wedding details.",
          patch.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        );
      const saved = await editWedding(user, patch.data, tag);
      return saved
        ? ok(saved)
        : fail(
            412,
            "WEDDING_CHANGED",
            "Reload the latest wedding before saving.",
          );
    }
    const parsed = weddingSchema.safeParse(body.value);
    if (!parsed.success)
      return fail(
        400,
        "VALIDATION_ERROR",
        "Check the wedding details.",
        parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      );
    const wedding = await createWedding(user, parsed.data);
    return wedding
      ? ok(wedding, 201)
      : fail(409, "WEDDING_EXISTS", "You already have a wedding.");
  } catch {
    return unavailable();
  }
}
