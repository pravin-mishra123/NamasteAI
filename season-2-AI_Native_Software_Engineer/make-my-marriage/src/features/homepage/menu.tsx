"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { links } from "./content";
import type { HomeActions } from "./landing";

export function MobileMenu({ action }: HomeActions) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <div
      className="lg:hidden"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        className="grid size-11 place-items-center rounded-lg"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="mobile-nav"
        ref={trigger}
        onClick={() => setOpen(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav
        id="mobile-nav"
        aria-label="Mobile navigation"
        hidden={!open}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-y bg-background px-6 py-4 shadow-lg"
        onClick={() => setOpen(false)}
      >
        {links.map(([label, url]) => (
          <a key={url} className="block py-3" href={url}>
            {label}
          </a>
        ))}
        {!action && (
          <Link className="block py-3 text-primary" href="/login">
            Sign in
          </Link>
        )}
        <Link
          className="block py-3 font-semibold text-primary"
          href={action?.href ?? "/signup"}
        >
          {action?.label ?? "Start planning"}
        </Link>
      </nav>
    </div>
  );
}
