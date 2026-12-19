import { redirect } from "next/navigation";
import { currentAccount } from "@/server/auth/session";
import { WeddingFrame } from "@/features/wedding/frame";
import { WeddingForm } from "@/features/wedding/form";

export const metadata = {
  title: "Wedding setup",
  robots: { index: false, follow: false },
};
export default async function Onboarding() {
  const user = await currentAccount();
  if (!user) redirect("/login");
  if (user.weddingId) redirect("/dashboard");
  return (
    <WeddingFrame
      user={user}
      setup
      title="Let's bring your wedding to life"
      subtitle="Fill in the essential details to establish your dedicated planning workspace."
    >
      <WeddingForm />
    </WeddingFrame>
  );
}
