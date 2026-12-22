"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { ShieldCheck, Info, X, LogOut } from "lucide-react";
import type { PublicUser } from "@/lib/contracts/auth";
import { finishAuthChange, useSessionSync } from "./session-sync";

export function Logout({
  accountId,
  weddingId,
  role,
}: {
  accountId: string;
  weddingId: string | null;
  role: PublicUser["role"];
}) {
  const { changedRole, dismiss } = useSessionSync(accountId, weddingId, role);
  const promoted = changedRole === "ADMIN";
  const [status, setStatus] = useState<"ready" | "pending" | "failed">("ready");
  async function logout() {
    setStatus("pending");
    try {
      const response = await fetch("/api/v1/auth/logout", { method: "POST" });
      if (response.ok || response.status === 401) {
        finishAuthChange("/login");
        return;
      }
    } catch {
      /* Keep the session visible until the server confirms logout. */
    }
    setStatus("failed");
  }
  return (
    <div className="relative">
      {changedRole &&
        createPortal(
          <aside
            role="status"
            className="fixed right-4 bottom-4 z-40 flex w-[min(390px,calc(100vw-2rem))] items-start gap-3 rounded-xl border bg-white p-4 text-sm shadow-lg"
          >
            {promoted ? (
              <ShieldCheck className="shrink-0 text-emerald-700" />
            ) : (
              <Info className="shrink-0 text-primary" />
            )}
            <div>
              <strong>
                {promoted ? "You’re now a Co-Admin" : "Your role has changed"}
              </strong>
              <p className="mt-1 text-muted-foreground">
                {promoted
                  ? "You can now invite and manage Managers for this wedding."
                  : "You’re now a Manager. You can continue planning the wedding, but organizer management is no longer available."}
              </p>
            </div>
            <button
              className="shrink-0 cursor-pointer p-1"
              aria-label="Dismiss role change"
              onClick={dismiss}
            >
              <X size={17} />
            </button>
          </aside>,
          document.body,
        )}
      <button
        className="flex h-11 cursor-pointer items-center gap-1.5 text-sm whitespace-nowrap text-muted-foreground hover:text-primary"
        disabled={status === "pending"}
        onClick={logout}
      >
        <LogOut size={17} className="hidden sm:block" />
        {status === "pending" ? "Logging out…" : "Logout"}
      </button>
      {status === "failed" && (
        <p
          className="absolute right-0 w-52 bg-card p-2 text-sm text-destructive"
          role="alert"
        >
          Couldn’t log out. Please try again.
        </p>
      )}
    </div>
  );
}
