import "@fontsource-variable/playfair-display";
import type { ReactNode } from "react";
import { Heart, Flower2 } from "lucide-react";
import { Brand } from "@/components/brand";
import { Logout } from "@/features/auth/logout";
import type { PublicUser } from "@/lib/contracts/auth";
import styles from "./wedding.module.css";

export function WeddingFrame({
  user,
  setup = false,
  title,
  subtitle,
  children,
}: {
  user: PublicUser;
  setup?: boolean;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  return (
    <>
      <header className={styles.header}>
        <Brand href="/" />
        <div className="flex items-center gap-2 sm:gap-3">
          <span
            aria-hidden
            className="grid size-8 place-items-center rounded-full bg-primary text-xs font-semibold text-white"
          >
            {initials}
          </span>
          <span className="hidden max-w-52 truncate text-sm font-medium sm:block">
            {user.name}
          </span>
          <span className="mx-1 h-4 border-l" />
          <Logout
            accountId={user.id}
            weddingId={user.weddingId}
            role={user.role}
          />
        </div>
      </header>
      <main className={styles.main}>
        <div className={styles.card} data-setup={setup}>
          {[false, true].map((right) => (
            <svg
              key={String(right)}
              aria-hidden="true"
              className={
                right
                  ? "absolute top-0 right-0 size-24 -scale-x-100"
                  : "absolute top-0 left-0 size-24"
              }
              fill="none"
              viewBox="0 0 100 100"
              stroke="#e6d9d5"
            >
              <path d="M0 0C28 0 42 14 42 42C14 42 0 28 0 0Z M0 16C18 16 26 24 26 42 M16 0C16 18 24 26 42 26" />
              <circle cx="14" cy="14" fill="#e6d9d5" r="2.2" />
            </svg>
          ))}
          <div className={setup ? styles.intro : "text-center"}>
            {setup ? (
              <p className="mb-2 text-xs font-semibold tracking-widest text-[#856233]">
                WEDDING SETUP
              </p>
            ) : (
              <span className={styles.emblem}>
                <Heart className="hidden sm:block" size={20} />
                <Flower2 className="sm:hidden" size={22} />
              </span>
            )}
            <h1>{title}</h1>
            <p className="mt-1 text-muted-foreground">{subtitle}</p>
          </div>
          {children}
        </div>
      </main>
    </>
  );
}
