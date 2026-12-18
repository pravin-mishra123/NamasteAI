import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-16">
      <Link href="/" className="mb-6 inline-block font-semibold text-primary">
        ← Make My Marriage
      </Link>
      <div className="max-w-md space-y-3 rounded-xl border bg-card p-6 sm:p-8">
        <h1 className="text-2xl font-semibold">Sign in</h1>
        <p className="text-muted-foreground">
          Organizer sign-in will be available when account setup is ready.
        </p>
      </div>
    </main>
  );
}
