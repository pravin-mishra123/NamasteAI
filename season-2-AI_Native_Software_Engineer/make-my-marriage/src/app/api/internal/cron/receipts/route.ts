import { responses } from "@/server/http/json";
import { connectDatabase } from "@/server/database/connection";
import { releaseExpiredReceipts } from "@/server/modules/expenses/receipt-quota";
export async function GET(request: Request) {
  const { ok, fail } = responses();
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret)
    return fail(401, "UNAUTHORIZED", "Invalid cron credentials.");
  try {
    await connectDatabase();
    return ok({ processed: await releaseExpiredReceipts() });
  } catch {
    return fail(503, "UNAVAILABLE", "Receipt cleanup unavailable.");
  }
}
