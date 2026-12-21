import "@fontsource-variable/playfair-display";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Info, LoaderCircle, ClockAlert } from "lucide-react";
import { Brand } from "@/components/brand";

export function AccessNotice({
  state,
}: {
  state: "checking" | "revoked" | "expired";
}) {
  const checking = state === "checking",
    revoked = state === "revoked";
  return (
    <div className="flex min-h-dvh flex-col bg-[#fbf9f6] text-sm text-muted-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-[5%] py-3 text-primary">
        <Brand href="/" />
        {!checking && (
          <Link className="flex items-center gap-2 font-medium" href="/">
            <ArrowLeft size={16} />
            Back to Home
          </Link>
        )}
      </header>
      <main className="grid flex-1 place-items-center px-4 py-6">
        <section className="flex w-full max-w-[500px] flex-col items-center gap-4 rounded-2xl border bg-white p-6 text-center shadow-sm sm:p-10">
          {checking ? (
            <LoaderCircle
              className="text-primary motion-safe:animate-spin"
              size={36}
            />
          ) : revoked ? (
            <Image
              src="/invite-revoked.jpg"
              width={224}
              height={167}
              alt=""
              className="w-44 rounded-lg sm:w-56"
            />
          ) : (
            <ClockAlert
              size={56}
              className="rounded-full bg-secondary p-3 text-primary"
            />
          )}
          <h1 className="font-['Playfair_Display_Variable',Georgia,serif] text-[28px] leading-tight font-semibold text-foreground sm:text-[32px]">
            {checking
              ? "Checking your access…"
              : revoked
                ? "Your wedding access has changed"
                : "Your session has expired"}
          </h1>
          <p>
            {checking
              ? "Please wait a moment while we verify your session."
              : revoked
                ? "You no longer have access to this wedding workspace."
                : "Please sign in again to continue."}
          </p>
          {revoked && (
            <>
              <p>
                Your account is still active. You can sign in again to create a
                wedding or accept a new invitation.
              </p>
              <p className="flex items-start gap-3 rounded-xl border border-[#eee0c6] bg-[#fdf8ee] p-4 text-left">
                <Info size={19} className="shrink-0 text-[#906723]" />
                If you believe this was a mistake, please contact the wedding
                Admin.
              </p>
            </>
          )}
          {!checking && (
            <>
              <Link
                prefetch={false}
                href="/login"
                className="mt-2 w-full rounded-lg bg-primary p-3.5 font-semibold text-white hover:brightness-90"
              >
                Sign in again
              </Link>
              <Link
                href="/"
                className="w-full rounded-lg border p-3.5 font-semibold text-primary hover:bg-secondary"
              >
                Back to Home
              </Link>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
