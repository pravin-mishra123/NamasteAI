import { summaryQuery } from "@/lib/contracts/expenses";
import { organizerAccess } from "@/server/http/organizer-access";
import { responses } from "@/server/http/json";
import { expenseSummary } from "@/server/modules/expenses/summary";
export async function GET(request: Request) {
  const { ok, fail } = responses();
  try {
    const access = await organizerAccess(request, fail);
    if (access instanceof Response) return access;
    const query = summaryQuery.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!query.success)
      return fail(
        400,
        "VALIDATION_ERROR",
        "Check the expense dates and filters.",
      );
    return ok(await expenseSummary(access.wedding, query.data));
  } catch {
    return fail(
      503,
      "UNAVAILABLE",
      "Couldn’t load expense analytics. Please try again.",
    );
  }
}
