import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { SidebarProvider } from "@/features/wedding/sidebar";

export default async function OrganizerLayout({
  children,
}: {
  children: ReactNode;
}) {
  const collapsed = (await cookies()).get("mmm-sidebar")?.value === "collapsed";
  return (
    <SidebarProvider initialCollapsed={collapsed}>{children}</SidebarProvider>
  );
}
