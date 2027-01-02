import { z } from "zod";
import { organizerAccess } from "@/server/http/organizer-access";
import { responses, readJson } from "@/server/http/json";
import { expenseQuery, expenseCreate } from "@/lib/contracts/expenses";
import { createExpense, listExpenses } from "@/server/modules/expenses/service";
async function handle(request: Request) {
  const { ok, fail, list } = responses();
  try {
    const access = await organizerAccess(request, fail);
    if (access instanceof Response) return access;
    const { wedding, user } = access;
    if (request.method === "GET") {
      const query = expenseQuery.safeParse(
        Object.fromEntries(new URL(request.url).searchParams),
      );
      if (!query.success)
        return fail(
          400,
          "VALIDATION_ERROR",
          "Check the search, filters, sort order and page.",
        );
      const result = await listExpenses(wedding.id, query.data);
      return list(result.data, result.pagination);
    }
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
    const parsed = expenseCreate.safeParse(body.value);
    if (!parsed.success)
      return fail(
        400,
        "VALIDATION_ERROR",
        "Check your expense details.",
        parsed.error.issues.map((i) => ({
          field: String(i.path[0] ?? "form"),
          message: i.message,
        })),
      );
    const result = await createExpense(user, wedding.id, parsed.data, key.data);
    if (result === "denied")
      return fail(403, "FORBIDDEN", "Wedding access changed.");
    if (result === "conflict")
      return fail(
        409,
        "IDEMPOTENCY_CONFLICT",
        "Check your expense history before saving again.",
      );
    if (typeof result === "string") {
      const message =
        result === "receiptMediaId"
          ? "This receipt is unavailable. Upload it again or remove it."
          : result === "eventId"
            ? "This event is no longer available. Select another event or remove the link."
            : "This category is no longer available. Select another category.";
      return fail(422, "SELECTION_UNAVAILABLE", message, [
        { field: result, message },
      ]);
    }
    return ok(result, 201);
  } catch {
    return fail(
      503,
      "UNAVAILABLE",
      "The expense service is unavailable. Please try again.",
    );
  }
}
export { handle as GET, handle as POST };
