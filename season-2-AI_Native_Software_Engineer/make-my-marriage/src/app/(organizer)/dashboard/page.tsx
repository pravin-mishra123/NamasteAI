import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Organizer dashboard",
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-3 px-6 py-16">
      <h1 className="text-3xl font-semibold">Organizer dashboard</h1>
      <p className="text-muted-foreground">
        Your wedding workspace will appear here when organizer setup is ready.
      </p>
    </main>
  );
}
