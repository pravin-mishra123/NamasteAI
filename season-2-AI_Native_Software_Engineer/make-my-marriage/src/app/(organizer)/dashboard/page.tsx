import { redirect } from "next/navigation";
import { countEvents } from "@/server/modules/events/schedule";
import { currentAccount } from "@/server/auth/session";
import {
  currentWedding,
  websiteStatus,
} from "@/server/modules/wedding/workspace";
import { WeddingFrame } from "@/features/wedding/frame";
import { Overview } from "@/features/wedding/overview";

export const metadata = {
  title: "Organizer dashboard",
  robots: { index: false, follow: false },
};
export default async function Dashboard() {
  const user = await currentAccount();
  if (!user) redirect("/login");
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
  const [status, eventCount] = await Promise.all([
    websiteStatus(user),
    countEvents(wedding.id),
  ]);
  return (
    <Overview
      user={user}
      initial={wedding}
      status={status}
      eventCount={eventCount}
    />
  );
}
