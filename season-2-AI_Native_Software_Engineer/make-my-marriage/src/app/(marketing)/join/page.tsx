import "@fontsource-variable/playfair-display";
import { InvitationFlow } from "@/features/organizers/join";

export const metadata = {
  title: "Organizer invitation",
  robots: { index: false, follow: false },
};

export default function Join() {
  return <InvitationFlow />;
}
