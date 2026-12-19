import type { Metadata } from "next";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/playfair-display/wght-italic.css";
import { redirect } from "next/navigation";
import { currentAccount } from "@/server/auth/session";
import { AuthScreen } from "@/features/auth/auth-screen";

export const metadata: Metadata = {
  title: "Log in",
  robots: { index: false, follow: false },
};
export default async function LoginPage() {
  if (await currentAccount()) redirect("/onboarding");
  return <AuthScreen login />;
}
