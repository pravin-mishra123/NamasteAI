import { currentAccount } from "@/server/auth/session";
import { responses } from "@/server/http/json";

export async function GET() {
  const { ok, fail, unavailable } = responses();
  try {
    const user = await currentAccount();
    return user
      ? ok(user)
      : fail(401, "INVALID_SESSION", "Sign in to continue.");
  } catch {
    return unavailable();
  }
}
