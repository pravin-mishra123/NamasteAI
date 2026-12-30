"use client";

import { useEffect, useState } from "react";
import type { PublicUser } from "@/lib/contracts/auth";
import { useRouter } from "next/navigation";

const changeKey = "mmm:session-change";
export const sessionEnded = "mmm:session-ended";

export function redirectAfterSessionEnd(
  destination:
    "/access-check" | "/access-revoked" | "/session-expired" | "/login",
) {
  window.dispatchEvent(new Event(sessionEnded));
  window.location.replace(destination);
}

export function finishAuthChange(
  destination: "/login" | "/onboarding" | "/dashboard",
) {
  notifySessionChange();
  window.location.replace(destination);
}

export function notifySessionChange() {
  try {
    // Only notify other tabs. The HttpOnly cookie remains the source of identity.
    localStorage.setItem(changeKey, crypto.randomUUID());
  } catch {
    // Storage may be disabled. Tabs also check the session when restored.
  }
}

export function HomeSessionSync() {
  const router = useRouter();
  useEffect(() => subscribeToSessionChanges(() => router.refresh()), [router]);
  return null;
}

export function useSessionSync(
  accountId: string | null,
  weddingId: string | null = null,
  role: PublicUser["role"] = null,
) {
  const router = useRouter();
  const [changedRole, setChangedRole] = useState<PublicUser["role"]>(null);
  useEffect(() => {
    let pending: AbortController | undefined;
    async function check(reason?: "storage" | "restore" | "visible") {
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      const { signal } = controller;
      // Leave time for the next 15-second poll even if the response stalls.
      const timeout = window.setTimeout(() => {
        controller.abort();
        if (pending === controller) pending = undefined;
      }, 10000);
      try {
        const response = await fetch("/api/v1/auth/me", {
          cache: "no-store",
          signal,
        });
        if (response.status === 401) {
          if (!accountId || signal.aborted) return;
          const { error } = await response.json();
          if (signal.aborted) return;
          redirectAfterSessionEnd(
            error.code === "ACCESS_REVOKED"
              ? "/access-revoked"
              : error.code === "SESSION_EXPIRED" ||
                  (weddingId && reason !== "storage")
                ? "/session-expired"
                : "/login",
          );
          return;
        }
        if (!response.ok) return;
        const { data } = await response.json();
        if (
          !signal.aborted &&
          (data.id !== accountId || data.weddingId !== weddingId)
        ) {
          window.location.replace(
            data.weddingId ? "/dashboard" : "/onboarding",
          );
        } else if (!signal.aborted && role && data.role && data.role !== role) {
          setChangedRole(data.role);
          router.refresh();
        }
      } catch {
        // An interrupted request or a network failure does not imply logout.
      } finally {
        window.clearTimeout(timeout);
        if (pending === controller) pending = undefined;
      }
    }
    const unsubscribe = subscribeToSessionChanges(check);
    // An Admin may remove a Manager from a different device.
    const interval = weddingId
      ? window.setInterval(() => {
          if (!document.hidden && !pending) void check();
        }, 15000)
      : undefined;
    // A cached route may have been rendered before the latest cookie change.
    void check();
    return () => {
      pending?.abort();
      window.clearInterval(interval);
      unsubscribe();
    };
  }, [accountId, weddingId, role, router]);
  return { changedRole, dismiss: () => setChangedRole(null) };
}

export function subscribeToSessionChanges(
  check: (reason: "storage" | "restore" | "visible") => void,
) {
  function onStorage(event: StorageEvent) {
    if (event.key === changeKey) void check("storage");
  }
  function onRestore(event: PageTransitionEvent) {
    if (event.persisted) void check("restore");
  }
  function onVisibility() {
    if (!document.hidden) void check("visible");
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener("pageshow", onRestore);
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pageshow", onRestore);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
