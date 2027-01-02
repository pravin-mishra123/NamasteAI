"use client";

import { TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import ui from "../events/events.module.css";
import s from "./analytics.module.css";

export function SummaryError({ title }: { title: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div className={s.empty} role="alert">
      <TriangleAlert />
      <h3>Couldn’t load {title}</h3>
      <p>Please check your connection and try again.</p>
      <button
        type="button"
        className={ui.primary}
        disabled={pending}
        onClick={() => startTransition(() => router.refresh())}
      >
        {pending ? "Retrying…" : "Retry"}
      </button>
    </div>
  );
}
