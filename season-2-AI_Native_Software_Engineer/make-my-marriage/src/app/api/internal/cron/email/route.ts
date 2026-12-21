import { responses } from "@/server/http/json";
import { connectDatabase } from "@/server/database/connection";
import { drainInvitations } from "@/server/modules/organizers/mail";
export async function GET(request: Request) {
  const { ok, fail } = responses();
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret)
    return fail(401, "UNAUTHORIZED", "Invalid cron credentials.");
  try {
    await connectDatabase();
    return ok(await drainInvitations());
  } catch {
    return fail(503, "UNAVAILABLE", "Email processing unavailable.");
  }
}
