import { AccessNotice } from "@/features/auth/access-notice";
export const metadata = {
  title: "Wedding access changed",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <AccessNotice state="revoked" />;
}
