import { redirect } from "next/navigation";
import { currentAccount, sessionFailure } from "@/server/auth/session";
export default async function Page() {
  const account = await currentAccount();
  if (account) redirect(account.weddingId ? "/dashboard" : "/onboarding");
  redirect(
    (await sessionFailure()) === "ACCESS_REVOKED"
      ? "/access-revoked"
      : "/session-expired",
  );
}
