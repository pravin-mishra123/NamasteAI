"use client";
import { useEffect, useRef } from "react";
import { CheckCircle2, X } from "lucide-react";
export function finishExpense(
  weddingId: string,
  action: "receiptRemoved" | "receiptChanged" | "added" | "updated" | "deleted",
  url: string,
) {
  try {
    sessionStorage.setItem("mmm:expense:" + weddingId, action);
  } catch {
    /* Optional feedback */
  }
  window.location.replace(url);
}
export function ExpenseNotice({ weddingId }: { weddingId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    try {
      const key = "mmm:expense:" + weddingId;
      const action = sessionStorage.getItem(key);
      if (node && action) {
        const label = node.querySelector("span");
        if (label)
          label.textContent =
            action === "receiptRemoved"
              ? "Receipt removed successfully."
              : action === "receiptChanged"
                ? "Expense and receipt updated successfully."
                : "Expense " +
                  (action === "updated" || action === "deleted"
                    ? action
                    : "added") +
                  " successfully.";
        node.hidden = false;
        sessionStorage.removeItem(key);
      }
    } catch {
      /* Feedback is optional when browser storage is disabled. */
    }
    if (node && !node.hidden) {
      const timer = setTimeout(() => {
        node.hidden = true;
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [weddingId]);
  return (
    <div
      role="status"
      hidden
      ref={ref}
      className="fixed right-4 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] z-30 max-w-[calc(100vw-2rem)] rounded-xl border bg-white px-4 py-2 shadow-lg"
    >
      <div className="flex items-center gap-3">
        <CheckCircle2 className="text-emerald-700" />
        <span />
        <button
          aria-label="Dismiss"
          className="min-h-11"
          onClick={() => {
            if (ref.current) ref.current.hidden = true;
          }}
        >
          <X size={18} />
        </button>
      </div>
    </div>
  );
}
