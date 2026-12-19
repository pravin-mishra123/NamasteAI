"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { finishAuthChange, useSessionSync } from "./session-sync";

export function Logout({ accountId }: { accountId: string }) {
  useSessionSync(accountId);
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
    <div className="mt-5">
      <Button
        variant="outline"
        className="h-11"
        disabled={status === "pending"}
        onClick={logout}
      >
        {status === "pending" ? "Logging out…" : "Log out"}
      </Button>
      {status === "failed" && (
        <p role="alert">Couldn’t log out. Please try again.</p>
      )}
    </div>
  );
}
