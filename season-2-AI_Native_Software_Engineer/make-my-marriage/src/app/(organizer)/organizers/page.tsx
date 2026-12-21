import "@fontsource-variable/playfair-display";
import { redirect, notFound } from "next/navigation";
import { Navigation } from "@/features/wedding/navigation";
import layout from "@/features/wedding/overview.module.css";
import { Team } from "@/features/organizers/team";
import { currentAccount } from "@/server/auth/session";
import { currentWedding } from "@/server/modules/wedding/workspace";
import { roster, pending } from "@/server/modules/organizers/team";
export const metadata = {
  title: "Organizers",
  robots: { index: false, follow: false },
};
export default async function Organizers() {
  const user = await currentAccount();
  if (!user) redirect("/login");
  if (!user.weddingId) redirect("/onboarding");
  const wedding = await currentWedding(user);
  if (!wedding) notFound();
  const [members, invitations] = await Promise.all([
    roster(wedding.id),
    user.role === "ADMIN" ? pending(wedding.id) : null,
  ]);
  const date = new Date(wedding.weddingDate).toLocaleDateString("en-GB", {
    dateStyle: "long",
    timeZone: "UTC",
  });
  return (
    <div className={layout.layout}>
      <Navigation
        organizers
        user={user}
        name={wedding.name}
        summary={date + ", " + wedding.location.city}
      />
      <Team
        members={members}
        invitations={invitations}
        current={user.id}
        timezone={wedding.timezone}
      />
    </div>
  );
}
