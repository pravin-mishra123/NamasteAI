"use client";
import { useEffect, useRef } from "react";
import { CheckCircle2 } from "lucide-react";
export function EventSuccess() {
  const message = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = message.current;
    if (!node) return;
    try {
      if (sessionStorage.getItem("mmm:event-created")) {
        sessionStorage.removeItem("mmm:event-created");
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
      Event created successfully.
    </div>
  );
}
