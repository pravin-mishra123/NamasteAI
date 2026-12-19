import { Logout } from "@/features/auth/logout";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentAccount } from "@/server/auth/session";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Wedding setup",
  robots: { index: false, follow: false },
};
export default async function Onboarding() {
  const user = await currentAccount();
  if (!user) redirect("/login");
  return (
    <main className="m-auto w-full max-w-xl px-6 py-16 text-center">
      <p className="text-xs font-semibold tracking-widest text-primary uppercase">
        Make My Marriage
      </p>
      <h1 className="mt-6 font-serif text-4xl break-words">
        Welcome, {user.name}!
      </h1>
      <p className="my-6 leading-relaxed text-muted-foreground">
        You’re signed in. Wedding setup is coming soon. Until then, explore our
        sample wedding workspace.
      </p>
      <Button asChild className="h-11">
        <Link href="/#workspace">View sample workspace</Link>
      </Button>
      <Logout accountId={user.id} />
    </main>
  );
}
