"use client";
import { useEffect, useRef } from "react";
import { CheckCircle2, X } from "lucide-react";
export function Success() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    try {
      if (sessionStorage.getItem("mmm:task-created")) {
        sessionStorage.removeItem("mmm:task-created");
        node.hidden = false;
      }
    } catch {
      /* Storage is optional. */
    }
    const timer = setTimeout(() => {
      node.hidden = true;
    }, 5000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div
      hidden
      ref={ref}
      role="status"
      className="fixed right-4 bottom-5 z-30 max-w-[calc(100vw-2rem)] rounded-xl border bg-white p-4 shadow-lg"
    >
      <div className="flex items-center gap-3">
        <CheckCircle2 className="text-emerald-700" />
        Task created successfully.
        <button
          aria-label="Dismiss"
          onClick={() => {
            if (ref.current) ref.current.hidden = true;
          }}
        >
          <X size={17} />
        </button>
      </div>
    </div>
  );
}
