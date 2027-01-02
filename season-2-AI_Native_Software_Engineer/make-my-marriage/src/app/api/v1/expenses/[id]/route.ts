import { organizerAccess } from "@/server/http/organizer-access";
import { responses, readJson } from "@/server/http/json";
import {
  expensePatch,
  expenseTag,
  type ExpensePatch,
} from "@/lib/contracts/expenses";
import { changeExpense, findExpense } from "@/server/modules/expenses/service";

async function handle(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { ok, fail, noContent } = responses();
  const missing = () =>
    fail(404, "NOT_FOUND", "This expense is no longer available.");
  try {
    const access = await organizerAccess(request, fail);
    if (access instanceof Response) return access;
    const { user, wedding } = access;
    const { id } = await params;
    if (!/^[a-f0-9]{24}$/i.test(id)) return missing();
    const respond = (value: { id: string; revision: number }) => {
      const response = ok(value);
      response.headers.set("ETag", expenseTag(value.id, value.revision));
      return response;
    };
    if (request.method === "GET") {
      const row = await findExpense(wedding.id, id);
      return row ? respond(row) : missing();
    }
    const denied = () =>
      fail(403, "ADMIN_REQUIRED", "Only Admins can edit or delete expenses.");
    if (user.role !== "ADMIN") return denied();
    const tag = request.headers.get("If-Match");
    if (!tag)
      return fail(428, "PRECONDITION_REQUIRED", "Expense revision required.");
    let patch: ExpensePatch | null = null;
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
      const parsed = expensePatch.safeParse(body.value);
      if (!parsed.success)
        return fail(400, "VALIDATION_ERROR", "Check your expense details.");
      patch = parsed.data;
    }
    const result = await changeExpense(user, wedding.id, id, tag, patch);
    if (result === "denied") return denied();
    if (result === "missing") return missing();
    if (result === "stale")
      return fail(
        412,
        "EXPENSE_CHANGED",
        "Another organizer updated this expense.",
      );
    if (typeof result === "string") {
      const message =
        result === "receiptMediaId"
          ? "This receipt is unavailable. Upload it again or remove it."
          : result === "categoryId"
            ? "Select an available category."
            : "Select an available event or remove the link.";
      return fail(422, "SELECTION_UNAVAILABLE", message, [
        { field: result, message },
      ]);
    }
    return patch ? respond(result) : noContent();
  } catch {
    return fail(
      503,
      "UNAVAILABLE",
      "Couldn’t access expenses. Please try again.",
    );
  }
}
export { handle as GET, handle as PATCH, handle as DELETE };
