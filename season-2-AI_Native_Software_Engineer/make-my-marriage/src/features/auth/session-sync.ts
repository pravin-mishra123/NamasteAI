"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const changeKey = "mmm:session-change";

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
) {
  useEffect(() => {
    let pending: AbortController | undefined;
    async function check() {
      pending?.abort();
      const controller = new AbortController();
      pending = controller;
      const { signal } = controller;
      try {
        const response = await fetch("/api/v1/auth/me", {
          cache: "no-store",
          signal,
        });
        if (response.status === 401) {
          if (!signal.aborted && accountId) window.location.replace("/login");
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
        }
      } catch {
        // An interrupted request or a network failure does not imply logout.
      }
    }
    const unsubscribe = subscribeToSessionChanges(check);
    // A cached route may have been rendered before the latest cookie change.
    void check();
    return () => {
      pending?.abort();
      unsubscribe();
    };
  }, [accountId, weddingId]);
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
