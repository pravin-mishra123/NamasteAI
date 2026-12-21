"use client";
import { useEffect, useRef } from "react";
import { CheckCircle2 } from "lucide-react";
const messages = {
  created: "Event created successfully.",
  updated: "Event updated successfully.",
  cancelled: "Event cancelled successfully.",
  reactivated: "Event reactivated successfully.",
  deleted: "Event deleted successfully.",
};
export function notifyEvent(action: keyof typeof messages) {
  try {
    sessionStorage.setItem("mmm:event-message", action);
  } catch {
    /* Storage may be disabled. */
  }
}
export function EventSuccess() {
  const message = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = message.current;
    if (!node) return;
    try {
      const action = sessionStorage.getItem("mmm:event-message");
      if (action && Object.hasOwn(messages, action)) {
        sessionStorage.removeItem("mmm:event-message");
        node.querySelector("span")!.textContent =
          messages[action as keyof typeof messages];
        node.hidden = false;
      }
    } catch {
      /* Storage may be disabled. */
    }
    const timeout = setTimeout(() => {
      node.hidden = true;
    }, 4000);
    return () => clearTimeout(timeout);
  }, []);
  return (
    <div
      role="status"
      ref={message}
      hidden
      className="fixed right-4 bottom-5 z-20 rounded-xl bg-foreground px-5 py-3 text-white shadow-lg"
    >
      <CheckCircle2 className="mr-2 inline" size={18} />
      <span />
    </div>
  );
}
