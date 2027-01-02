import { Suspense } from "react";
import { ExpenseNotice } from "@/features/expenses/notice";
import { ExpenseOverview } from "@/features/expenses/overview";
import { SummaryLoading } from "@/features/expenses/analytics";
import { redirect } from "next/navigation";
import { countEvents } from "@/server/modules/events/schedule";
import { workspaceAccount } from "@/server/auth/workspace";
import {
  currentWedding,
  websiteStatus,
} from "@/server/modules/wedding/workspace";
import { WeddingFrame } from "@/features/wedding/frame";
import { Overview } from "@/features/wedding/overview";
import { taskSummary } from "@/server/modules/tasks/service";
import { TaskProgress } from "@/features/tasks/progress";

export const metadata = {
  title: "Organizer dashboard",
  robots: { index: false, follow: false },
};
export default async function Dashboard() {
  const user = await workspaceAccount();
  if (!user.weddingId) redirect("/onboarding");
  const wedding = await currentWedding(user);
  if (!wedding)
    return (
      <WeddingFrame
        user={user}
        title="Wedding unavailable"
        subtitle="We couldn’t load your wedding. Please try again later."
      >
        {null}
      </WeddingFrame>
    );
  const [status, eventCount, summary] = await Promise.all([
    websiteStatus(user),
    countEvents(wedding.id),
    taskSummary(wedding).catch(() => null),
  ]);
  return (
    <Overview
      user={user}
      initial={wedding}
      status={status}
      eventCount={eventCount}
      progress={
        <>
          <TaskProgress summary={summary} />
          <ExpenseNotice weddingId={wedding.id} />
          <Suspense fallback={<SummaryLoading />}>
            <ExpenseOverview wedding={wedding} />
          </Suspense>
        </>
      }
    />
  );
}
