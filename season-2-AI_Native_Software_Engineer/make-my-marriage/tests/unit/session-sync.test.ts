import { expect, test, vi } from "vitest";
import {
  redirectAfterSessionEnd,
  sessionEnded,
  subscribeToSessionChanges,
} from "@/features/auth/session-sync";

test("session expiry releases the editor guard before the access check", () => {
  const calls: string[] = [];
  const browser = Object.assign(new EventTarget(), {
    location: { replace: (path: string) => calls.push(path) },
  });
  browser.addEventListener(sessionEnded, () => calls.push("released"));
  vi.stubGlobal("window", browser);
  try {
    redirectAfterSessionEnd("/access-check");
    expect(calls).toEqual(["released", "/access-check"]);
  } finally {
    vi.unstubAllGlobals();
  }
});

test("roster refresh runs on tab return and cached restore, and stops on unmount", () => {
  const page = Object.assign(new EventTarget(), { hidden: true });
  const browser = new EventTarget();
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", browser);
  try {
    const refresh = vi.fn();
    const unsubscribe = subscribeToSessionChanges(refresh);
    page.dispatchEvent(new Event("visibilitychange"));
    browser.dispatchEvent(new Event("pageshow"));
    expect(refresh).not.toHaveBeenCalled();
    page.hidden = false;
    page.dispatchEvent(new Event("visibilitychange"));
    browser.dispatchEvent(
      Object.assign(new Event("pageshow"), { persisted: true }),
    );
    unsubscribe();
    page.dispatchEvent(new Event("visibilitychange"));
    expect(refresh.mock.calls).toEqual([["visible"], ["restore"]]);
  } finally {
    vi.unstubAllGlobals();
  }
});
