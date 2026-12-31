"use client";
import { useEffect, useState, type ReactElement, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { X } from "lucide-react";
import { Modal } from "../events/modal";
import s from "./browse.module.css";

export function TaskPanel({
  open,
  onOpenChange,
  title,
  trigger,
  children,
  className,
  align = "end",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  trigger: ReactElement;
  children: ReactNode;
  className: string;
  align?: "start" | "end";
}) {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)");
    const sync = () => setMobile(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      {mobile ? (
        open && (
          <Modal
            title={title}
            className={className}
            close={() => onOpenChange(false)}
          >
            {children}
          </Modal>
        )
      ) : (
        <Popover.Portal>
          <Popover.Content
            aria-label={title}
            align={align}
            className={s.panel + " " + className}
            sideOffset={8}
            collisionPadding={14}
          >
            <div className="flex items-center justify-between gap-3">
              <strong className="text-base">{title}</strong>
              <Popover.Close
                aria-label="Close"
                className="cursor-pointer rounded-full p-2 hover:bg-muted"
              >
                <X size={17} />
              </Popover.Close>
            </div>
            {children}
          </Popover.Content>
        </Popover.Portal>
      )}
    </Popover.Root>
  );
}
