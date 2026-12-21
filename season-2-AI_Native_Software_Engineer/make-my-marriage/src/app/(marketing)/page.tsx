import type { Metadata } from "next";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/playfair-display/wght-italic.css";
import { Navigation, Footer, Hero, Closing } from "@/features/homepage/landing";
import { Workspace } from "@/features/homepage/workspace";
import { Planning, GuestExperience } from "@/features/homepage/showcase";
import "./homepage.css";
import { currentAccount } from "@/server/auth/session";
import { HomeSessionSync } from "@/features/auth/session-sync";

export const metadata: Metadata = {
  title: {
    absolute: "Make My Marriage | Wedding planning for couples and families",
  },
  description:
    "Plan your wedding together. Organize ceremonies, assign tasks, record expenses and collect household RSVPs in one shared wedding workspace.",
};

export default async function HomePage() {
  const user = await currentAccount();
  const action = user
    ? user.weddingId
      ? { href: "/dashboard", label: "Go to dashboard" }
      : { href: "/onboarding", label: "Continue setup" }
    : null;
  return (
    <div className="homepage" id="top">
      <HomeSessionSync />
      <Navigation action={action} />
      <main>
        <Hero action={action} />
        <Workspace />
        <Planning />
        <GuestExperience />
        <Closing action={action} />
      </main>
      <Footer action={action} />
    </div>
  );
}
