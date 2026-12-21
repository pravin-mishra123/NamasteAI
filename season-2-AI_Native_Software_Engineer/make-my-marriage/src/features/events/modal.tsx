"use client";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./manage.module.css";
export function Modal({
  title,
  description,
  children,
  close,
  busy = false,
  className = "",
  icon,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  close: () => void;
  busy?: boolean;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={styles.scrim} />
        <Dialog.Content
          className={styles.modal + " " + className}
          onOpenAutoFocus={(e) => {
            const safe = (e.target as HTMLElement).querySelector<HTMLElement>(
              "[data-safe]",
            );
            if (safe) {
              e.preventDefault();
              safe.focus();
            }
          }}
        >
          <Dialog.Close
            aria-label="Close"
            disabled={busy}
            className="absolute top-4 right-4 cursor-pointer rounded-full p-2 hover:bg-muted"
          >
            <X size={19} />
          </Dialog.Close>
          {icon && <div className={styles.symbol}>{icon}</div>}
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description
            className={
              description
                ? "mt-3 leading-relaxed text-muted-foreground"
                : "sr-only"
            }
          >
            {description || title}
          </Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
