import "server-only";
import "@fontsource-variable/playfair-display";
import { redirect, notFound } from "next/navigation";
import type { ReactNode } from "react";
import { workspaceAccount } from "@/server/auth/workspace";
import { currentWedding } from "@/server/modules/wedding/workspace";
import { Navigation } from "@/features/wedding/navigation";
import layout from "@/features/wedding/overview.module.css";
import styles from "./events.module.css";

export async function eventWorkspace() {
  const user = await workspaceAccount();
  if (!user.weddingId) redirect("/onboarding");
  const wedding = await currentWedding(user);
  if (!wedding) notFound();
  return { user, wedding };
}
export function EventFrame({
  tasks = false,
  expenses = false,
  user,
  wedding,
  children,
}: Awaited<ReturnType<typeof eventWorkspace>> & {
  children: ReactNode;
  tasks?: boolean;
  expenses?: boolean;
}) {
  const date = new Date(wedding.weddingDate).toLocaleDateString("en-GB", {
    dateStyle: "long",
    timeZone: "UTC",
  });
  return (
    <div className={layout.layout}>
      <Navigation
        events={!tasks && !expenses}
        expenses={expenses}
        tasks={tasks}
        user={user}
        name={wedding.name}
        summary={date + ", " + wedding.location.city}
      />
      <main className={styles.main}>{children}</main>
    </div>
  );
}
