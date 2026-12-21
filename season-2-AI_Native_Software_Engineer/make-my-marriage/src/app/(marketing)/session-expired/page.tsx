import { AccessNotice } from "@/features/auth/access-notice";
export const metadata = {
  title: "Session expired",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <AccessNotice state="expired" />;
}
