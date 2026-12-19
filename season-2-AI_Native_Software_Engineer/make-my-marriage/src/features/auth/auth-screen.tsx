import Link from "next/link";
import { ArrowLeft, CheckCircle2, Circle, Users } from "lucide-react";
import { Brand } from "@/components/brand";
import { AuthForm } from "./auth-form";
import styles from "./auth-screen.module.css";

function PlanningPreview() {
  return (
    <aside
      className={`${styles.preview} hidden flex-col justify-between border-r bg-[#f5f3f0] px-[3.7vw] lg:flex`}
    >
      <Brand href="/" />
      <div className="mx-auto my-4 w-full max-w-lg">
        <h2 className="font-['Playfair_Display_Variable',Georgia,serif] text-[clamp(2.2rem,min(3.4vw,5.8dvh),3.75rem)] leading-[1.13] font-medium tracking-tight text-balance">
          Beautiful beginnings <em className="text-primary">start here.</em>
        </h2>
        <p className="mt-5 max-w-sm leading-relaxed text-muted-foreground">
          Every detail, every celebration and everyone you love. Together in one
          place.
        </p>
        <div
          className={`${styles.card} mt-8 rounded-2xl border bg-white p-6 text-sm shadow-[0_12px_42px_-24px_#702d4333]`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
              Planning overview
            </span>
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-primary">
              ● On track
            </span>
          </div>
          <p className="mt-6 flex justify-between">
            Checklist progress <strong>68%</strong>
          </p>
          <div className="my-3 h-2 rounded-full bg-muted">
            <div className="h-full w-[68%] rounded-full bg-primary" />
          </div>
          <p className="my-5 flex items-center gap-2 border-y py-4">
            <Users className="size-4 text-primary" aria-hidden /> Guest RSVPs{" "}
            <span className="ml-auto font-medium">112 of 140 confirmed</span>
          </p>
          <ul className="space-y-4">
            {[
              "Venue and catering confirmed",
              "Digital invitations sent",
              "Finalize the ceremony schedule",
            ].map((label, i) => {
              const Icon = i === 2 ? Circle : CheckCircle2;
              return (
                <li key={label} className="flex items-center gap-2">
                  <Icon aria-hidden className="size-4 text-primary" />
                  {label}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {i === 2 ? "Due 12 Oct" : "Completed"}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <p className="border-t pt-4 text-xs text-muted-foreground">
        Sample wedding workspace · Aarav &amp; Meera
      </p>
    </aside>
  );
}

export function AuthScreen({ login = false }: { login?: boolean }) {
  return (
    <main className="grid min-h-dvh bg-[#fbf9f6] lg:grid-cols-[45%_55%]">
      <PlanningPreview />
      <div
        className={`${styles.content} flex flex-col justify-between px-5 sm:px-12`}
      >
        <div className="flex justify-center lg:hidden">
          <Brand href="/" />
        </div>
        <Link
          href="/"
          className="hidden w-fit items-center gap-2 text-sm text-muted-foreground hover:text-primary lg:flex"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to homepage
        </Link>
        <div className={`${styles.fields} mx-auto w-full max-w-md`}>
          <h1 className="font-['Playfair_Display_Variable',Georgia,serif] text-[2rem] leading-tight font-medium tracking-tight sm:text-4xl">
            {login ? "Welcome back." : "Create your account."}
          </h1>
          <p className="mt-3 mb-8 text-sm text-muted-foreground">
            {login
              ? "Let’s pick up where you left off."
              : "Start planning your celebration with your family."}
          </p>
          <AuthForm login={login} />
          <p className="mt-7 text-center text-sm text-muted-foreground">
            {login ? "New to Make My Marriage?" : "Already have an account?"}{" "}
            <Link
              href={login ? "/signup" : "/login"}
              className="font-semibold text-primary hover:underline"
            >
              {login ? "Create an account" : "Log in"}
            </Link>
          </p>
        </div>
        <p className="border-t pt-3 text-xs text-muted-foreground max-lg:text-center">
          © {new Date().getFullYear()} Make My Marriage
        </p>
      </div>
    </main>
  );
}
