"use client";
import { createContext, useContext, useState, type ReactNode } from "react";

const SidebarContext = createContext<{
  collapsed: boolean;
  toggle: () => void;
} | null>(null);

export function SidebarProvider({
  initialCollapsed,
  children,
}: {
  initialCollapsed: boolean;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  function toggle() {
    setCollapsed(!collapsed);
    document.cookie = `mmm-sidebar=${collapsed ? "expanded" : "collapsed"}; Path=/; SameSite=Lax`;
  }
  return (
    <SidebarContext.Provider value={{ collapsed, toggle }}>
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebar() {
  const context = useContext(SidebarContext);
  if (!context)
    throw new Error("Organizer navigation requires SidebarProvider");
  return context;
}
