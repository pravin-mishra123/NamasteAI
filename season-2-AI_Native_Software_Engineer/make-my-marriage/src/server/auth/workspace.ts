import "server-only";
import { redirect } from "next/navigation";
import { currentAccount, sessionFailure } from "./session";

export async function workspaceAccount() {
  const account = await currentAccount();
  if (account) return account;
  const reason = await sessionFailure();
  if (reason === "ACCESS_REVOKED") redirect("/access-revoked");
  if (reason === "SESSION_EXPIRED") redirect("/session-expired");
  redirect("/login");
}
