import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Organizer dashboard",
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-3 px-6 py-16">
      <Link href="/" className="mb-6 inline-block font-semibold text-primary">
        ← Make My Marriage
      </Link>
      <h1 className="text-3xl font-semibold">Organizer dashboard</h1>
      <p className="text-muted-foreground">
        Your wedding workspace will appear here when organizer setup is ready.
      </p>
    </main>
  );
}
