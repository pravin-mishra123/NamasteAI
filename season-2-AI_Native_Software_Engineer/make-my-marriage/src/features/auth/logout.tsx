"use client";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { finishAuthChange, useSessionSync } from "./session-sync";

export function Logout({
  accountId,
  weddingId,
}: {
  accountId: string;
  weddingId: string | null;
}) {
  useSessionSync(accountId, weddingId);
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
