import { currentAccount, sessionFailure } from "@/server/auth/session";
import { responses } from "@/server/http/json";

export async function GET() {
  const { ok, fail, unavailable } = responses();
  try {
    const user = await currentAccount();
    return user
      ? ok(user)
      : fail(401, await sessionFailure(), "Sign in to continue.");
  } catch {
    return unavailable();
  }
}
