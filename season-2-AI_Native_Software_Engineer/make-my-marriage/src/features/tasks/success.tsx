"use client";
import { useEffect, useRef } from "react";
import { CheckCircle2, X } from "lucide-react";
const feedback = "mmm:task-feedback";
export function showTaskSuccess(message: string) {
  window.dispatchEvent(new CustomEvent(feedback, { detail: message }));
}
export function taskSuccess(message: string, destination: string) {
  try {
    sessionStorage.setItem("mmm:task-created", message);
  } catch {
    /* Optional storage */
  }
  window.location.replace(destination);
}
export function Success() {
  const label = useRef<HTMLSpanElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    try {
      const message = sessionStorage.getItem("mmm:task-created");
      if (message && label.current) {
        label.current.textContent =
          message === "1" ? "Task created successfully." : message;
        sessionStorage.removeItem("mmm:task-created");
        node.hidden = false;
      }
    } catch {
      /* Storage is optional. */
    }
    let timer = window.setTimeout(() => {
      node.hidden = true;
    }, 5000);
    const show = (event: Event) => {
      if (!label.current) return;
      label.current.textContent = (event as CustomEvent<string>).detail;
      node.hidden = false;
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        node.hidden = true;
      }, 5000);
    };
    window.addEventListener(feedback, show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(feedback, show);
    };
  }, []);
  return (
    <div
      hidden
      ref={ref}
      role="status"
      className="fixed right-4 bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] z-30 max-h-[50dvh] max-w-[calc(100vw-2rem)] overflow-auto rounded-xl border bg-white p-4 shadow-lg"
    >
      <div className="flex items-center gap-3">
        <CheckCircle2 className="text-emerald-700" />
        <span ref={label} />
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
