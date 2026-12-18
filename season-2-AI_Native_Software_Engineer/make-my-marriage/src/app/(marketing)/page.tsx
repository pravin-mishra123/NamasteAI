import type { Metadata } from "next";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/playfair-display/wght-italic.css";
import { Navigation, Footer, Hero, Closing } from "@/features/homepage/landing";
import { Workspace } from "@/features/homepage/workspace";
import { Planning, GuestExperience } from "@/features/homepage/showcase";
import "./homepage.css";

export const metadata: Metadata = {
  title: {
    absolute: "Make My Marriage | Wedding planning for couples and families",
  },
  description:
    "Plan your wedding together. Organize ceremonies, assign tasks, record expenses and collect household RSVPs in one shared wedding workspace.",
};

export default function HomePage() {
  return (
    <div className="homepage" id="top">
      <Navigation />
      <main>
        <Hero />
        <Workspace />
        <Planning />
        <GuestExperience />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}
