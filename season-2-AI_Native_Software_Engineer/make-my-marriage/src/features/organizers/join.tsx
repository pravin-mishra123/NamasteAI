"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Info,
  Link2Off,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRoundCog,
  WifiOff,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { invitationToken, type Preview } from "@/lib/contracts/join";
import { AccountForm } from "../auth/auth-form";
import {
  notifySessionChange,
  subscribeToSessionChanges,
  useSessionSync,
} from "../auth/session-sync";
import { SecureAccount } from "./secure-account";
import styles from "./join.module.css";

const notices = {
  INVALID_LINK: [
    "Invalid invitation link",
    "We couldn’t verify this invitation. Open the complete link from your invitation email.",
    Link2Off,
  ],
  EXPIRED: [
    "This invitation has expired",
    "Wedding organizer invitations are valid for 7 days. Please contact the wedding Admin to request a new invitation.",
    Mail,
  ],
  REVOKED: [
    "Invitation no longer available",
    "This invitation is no longer active. Please contact the wedding Admin if you believe this is a mistake.",
    Mail,
  ],
  changed: [
    "Invitation status changed",
    "This invitation is no longer available. Ask the wedding Admin for an updated invitation.",
    Info,
  ],
  failed: [
    "We couldn’t check your invitation",
    "Check your connection and try again.",
    WifiOff,
  ],
  uncertain: [
    "We couldn’t confirm that you joined",
    "Try again to check the invitation before continuing. If you’ve been signed out, sign in with your new password to check your dashboard.",
    WifiOff,
  ],
  RATE_LIMITED: [
    "Please wait a moment",
    "Too many requests. Try again in a minute.",
    Info,
  ],
  mismatch: [
    "You’re signed in with a different account",
    "Switch to the account that received this invitation.",
    UserRoundCog,
  ],
  conflict: [
    "You’re already part of a wedding",
    "You can belong to only one wedding at a time. Contact the wedding Admin for assistance.",
    CalendarDays,
  ],
} as const;
type Screen =
  | keyof typeof notices
  | "loading"
  | "landing"
  | "login"
  | "signup"
  | "secure"
  | "confirm"
  | "accepting"
  | "success"
  | "accepted";

async function post(path: string, body: object, signal?: AbortSignal) {
  const response = await fetch("/api/v1/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (response.status >= 500) throw new Error();
  return response.json();
}

function JoinedSession({
  account,
}: {
  account: NonNullable<Preview["account"]>;
}) {
  useSessionSync(account.id, account.weddingId);
  return null;
}

export function InvitationFlow() {
  const [screen, show] = useState<Screen>("loading");
  const [data, setData] = useState<Preview>();
  const [attempt, recheck] = useState(0);
  const [message, setMessage] = useState("");
  const [switching, setSwitching] = useState(false);
  const [token, setToken] = useState("");
  const password = useRef<{ value: string; sessionTag: string } | undefined>(
    undefined,
  );
  const busy = useRef(false);
  const sessionChangedDuringAccept = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const account = data?.account;
  const auth = screen === "login" || screen === "signup";
  const done = screen === "success" || screen === "accepted";
  const notice =
    screen in notices ? notices[screen as keyof typeof notices] : null;
  const NoticeIcon = notice?.[2] ?? Info;
  const retry = ["failed", "uncertain", "RATE_LIMITED"].includes(screen);
  function refresh() {
    password.current = undefined;
    setData(undefined);
    setMessage("");
    show("loading");
    recheck((n) => n + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    const reload = () => window.location.reload();
    window.addEventListener("hashchange", reload);
    async function check() {
      const value = new URLSearchParams(location.hash.slice(1)).get("token");
      if (!invitationToken.safeParse(value).success || !value)
        return show("INVALID_LINK");
      setToken(value);
      try {
        const result = await post(
          "public/organizer-invitations/preview",
          { token: value },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (!result.success) {
          password.current = undefined;
          const code = result.error.code;
          return show(
            code === "EXPIRED" || code === "REVOKED" || code === "RATE_LIMITED"
              ? code
              : "INVALID_LINK",
          );
        }
        const preview: Preview = result.data;
        const resume =
          preview.step === "secure" &&
          !!preview.sessionTag &&
          password.current?.sessionTag === preview.sessionTag;
        if (!resume) password.current = undefined;
        setData(preview);
        show((current) =>
          resume
            ? "confirm"
            : (preview.step ??
              (current === "login" || current === "signup"
                ? current
                : "landing")),
        );
        if (preview.step === "accepted")
          history.replaceState(null, "", "/join");
      } catch {
        if (!controller.signal.aborted) {
          password.current = undefined;
          show("failed");
        }
      }
    }
    void check();
    const unsubscribe = subscribeToSessionChanges((reason) => {
      // Completed invitations have already discarded the fragment. Never
      // race an acceptance in flight with a preview of its previous state.
      if (reason !== "visible") password.current = undefined;
      if (!location.hash) return;
      if (busy.current) {
        sessionChangedDuringAccept.current = true;
        return;
      }
      controller.abort();
      setData((current) => (current?.account ? undefined : current));
      setMessage("");
      // Keep an anonymous form mounted while checking for a new session.
      show((current) =>
        current === "login" || current === "signup" ? current : "loading",
      );
      recheck((n) => n + 1);
    });
    return () => {
      unsubscribe();
      controller.abort();
      window.removeEventListener("hashchange", reload);
    };
  }, [attempt]);
  useEffect(() => {
    heading.current?.focus();
  }, [screen]);
  async function switchAccount() {
    setSwitching(true);
    try {
      const res = await fetch("/api/v1/auth/logout", { method: "POST" });
      if (!res.ok && res.status !== 401) throw new Error();
      notifySessionChange();
      refresh();
    } catch {
      setMessage("Couldn’t sign out. Check your connection and try again.");
    } finally {
      setSwitching(false);
    }
  }
  async function accept() {
    if (busy.current) return;
    busy.current = true;
    sessionChangedDuringAccept.current = false;
    show("accepting");
    try {
      const result = await post("organizers/accept", {
        token,
        freshPassword: password.current?.value,
        sessionTag: password.current?.sessionTag,
      });
      if (result.success) {
        history.replaceState(null, "", "/join");
        setToken("");
        setData((current) => current && { ...current, account: result.data });
        notifySessionChange();
        show("success");
      } else if (sessionChangedDuringAccept.current) {
        refresh();
      } else {
        const code = result.error.code;
        if (code === "PASSWORD_REUSED" || code === "PASSWORD_REQUIRED") {
          setMessage(result.error.message);
          show("secure");
        } else if (
          code === "INVALID_SESSION" ||
          code === "SESSION_CHANGED" ||
          code === "EMAIL_MISMATCH" ||
          code === "ALREADY_MEMBER"
        )
          refresh();
        else show(code === "RATE_LIMITED" ? code : "changed");
      }
    } catch {
      show("uncertain");
    } finally {
      busy.current = false;
      password.current = undefined;
    }
  }
  const title =
    notice?.[0] ??
    (
      {
        loading: "Checking your invitation…",
        landing: "You’re invited to help plan a wedding",
        login: "Sign in to continue",
        signup: "Create your account",
        secure: "Secure your account",
        confirm: "Join the wedding team",
        accepting: "Accepting invitation…",
        success: "Welcome to the team!",
        accepted: "You’re already on the team",
      } as Partial<Record<Screen, string>>
    )[screen];
  const back = (
    <Link prefetch={false} href="/">
      Back to Home
    </Link>
  );
  const change = (
    <button
      type="button"
      className="text-primary font-semibold"
      disabled={switching}
      onClick={switchAccount}
    >
      {switching ? "Signing out…" : "Switch account"}
    </button>
  );
  const summary = (
    <div className={styles.summary}>
      <div>
        Wedding<strong>{data?.weddingName}</strong>
      </div>
      <div>
        Your role<strong>Manager</strong>
      </div>
    </div>
  );
  const person = account && (
    <div className={styles.person}>
      <span>
        {account.name
          .split(/\s+/)
          .slice(0, 2)
          .map((n) => n[0])
          .join("")}
      </span>
      <div className="min-w-0 flex-1 text-left">
        <strong>{account.name}</strong>
        <p className="text-xs">{account.email}</p>
      </div>
      {screen !== "mismatch" && change}
    </div>
  );
  return (
    <div className={styles.page}>
      <header>
        <Brand href="/" />
        {!done && screen !== "accepting" && (
          <div className="flex items-center gap-1 text-xs font-medium text-primary">
            <ArrowLeft size={15} />
            {auth ? (
              <button onClick={refresh}>Back to invitation</button>
            ) : (
              back
            )}
          </div>
        )}
      </header>
      <main>
        <div className={auth ? "w-full max-w-[460px]" : "w-full max-w-[520px]"}>
          {auth && (
            <div className={styles.banner}>
              <Mail className="shrink-0 text-[#a77d38]" />
              <div className="flex-1">
                You’re invited to join<strong>{data?.weddingName}</strong>
              </div>
              <span>Manager</span>
            </div>
          )}
          <section aria-labelledby="join-title" className={styles.card}>
            {screen === "landing" && (
              <>
                <div className={styles.letter}>
                  <Image
                    src="/invite-letter.jpg"
                    width={512}
                    height={382}
                    alt=""
                    priority
                  />
                </div>
                <p className="text-[11px] font-semibold tracking-[.17em] text-[#886528]">
                  WEDDING ORGANIZER INVITATION
                </p>
              </>
            )}
            {(screen === "loading" || screen === "accepting") && (
              <LoaderCircle
                size={34}
                className="mx-auto text-primary motion-safe:animate-spin"
              />
            )}
            {notice &&
              (screen === "EXPIRED" || screen === "REVOKED" ? (
                <Image
                  className="mx-auto w-48"
                  src={
                    screen === "EXPIRED"
                      ? "/invite-expired.jpg"
                      : "/invite-revoked.jpg"
                  }
                  width={512}
                  height={382}
                  alt=""
                />
              ) : (
                <NoticeIcon className="mx-auto text-primary" size={46} />
              ))}
            {done && (
              <CheckCircle2 className="mx-auto text-emerald-700" size={54} />
            )}
            {screen === "secure" && (
              <ShieldCheck size={40} className="mx-auto text-primary" />
            )}
            <h1 id="join-title" ref={heading} tabIndex={-1}>
              {title}
            </h1>
            {screen === "landing" && (
              <>
                <p>You’ve been invited to join the wedding planning team for</p>
                <strong className={styles.name}>{data?.weddingName}</strong>
                <span className={styles.badge}>Manager</span>
                <div className={styles.permissions}>
                  <strong>What you’ll be able to do</strong>
                  {[
                    "Help organize wedding events.",
                    "Update wedding details with the team.",
                    "View your fellow organizers.",
                  ].map((t) => (
                    <div key={t}>
                      <CheckCircle2 size={16} />
                      {t}
                    </div>
                  ))}
                </div>
                <p>
                  Sign in or create an account using the email address that
                  received this invitation.
                </p>
                <button className="primary" onClick={() => show("login")}>
                  Sign in to continue
                </button>
                <button className="secondary" onClick={() => show("signup")}>
                  Create an account
                </button>
                <p className="flex items-center justify-center gap-2 text-xs">
                  <LockKeyhole size={14} />
                  This invitation is private. Please don’t share this link.
                </p>
              </>
            )}
            {auth && (
              <>
                <p>
                  {screen === "login" ? "Sign in" : "Create an account"} to join
                  the wedding planning team.
                </p>
                <div className="text-left">
                  <AccountForm
                    key={screen}
                    login={screen === "login"}
                    invitation={{
                      token,
                      onSuccess: () => {
                        notifySessionChange();
                        refresh();
                      },
                    }}
                  />
                </div>
                {screen === "login" ? (
                  <p>
                    New to Make My Marriage?{" "}
                    <button onClick={() => show("signup")}>
                      Create an account
                    </button>
                  </p>
                ) : (
                  <p>
                    Already have an account?{" "}
                    <button onClick={() => show("login")}>Sign in</button>
                  </p>
                )}
              </>
            )}
            {screen === "secure" && (
              <>
                <p>Set a new password before joining the wedding workspace.</p>
                {summary}
                {person}
                <SecureAccount
                  message={message}
                  onContinue={(value) => {
                    if (!data?.sessionTag) return refresh();
                    password.current = { value, sessionTag: data.sessionTag };
                    setMessage("");
                    show("confirm");
                  }}
                />
                <Link prefetch={false} href="/">
                  Cancel
                </Link>
              </>
            )}
            {(screen === "confirm" || screen === "accepting") && (
              <>
                <p>
                  You’re about to join the wedding workspace for{" "}
                  {data?.weddingName}.
                </p>
                {summary}
                {screen === "confirm" && (
                  <>
                    {person}
                    <p className="rounded-lg bg-[#faf6ef] p-4 text-left">
                      As a Manager, you can collaborate on wedding details and
                      events. Only Admins can manage invitations.
                    </p>
                    <button
                      className="primary"
                      onClick={accept}
                      disabled={switching}
                    >
                      Accept Invitation
                    </button>
                    <Link prefetch={false} href="/">
                      Not now
                    </Link>
                    <p className="text-xs">
                      You can belong to only one wedding workspace at a time.
                    </p>
                  </>
                )}
              </>
            )}
            {done && account && (
              <>
                <JoinedSession account={account} />
                <p>
                  You’ve {screen === "accepted" ? "already " : ""}joined the
                  wedding planning team for {data?.weddingName}.
                </p>
                {summary}
                <Link prefetch={false} className="primary" href="/dashboard">
                  Go to Dashboard →
                </Link>
              </>
            )}
            {notice && (
              <>
                <p>{notice[1]}</p>
                {screen === "mismatch" && person}
                {screen === "conflict" && (
                  <Link prefetch={false} className="primary" href="/dashboard">
                    Go to My Dashboard
                  </Link>
                )}
                {retry && (
                  <button className="primary" onClick={refresh}>
                    Try again
                  </button>
                )}
                {screen === "mismatch" || screen === "conflict" ? (
                  change
                ) : (
                  <Link prefetch={false} className="secondary" href="/login">
                    Sign in
                  </Link>
                )}
                {back}
              </>
            )}
            {screen !== "secure" && message && <p role="alert">{message}</p>}
          </section>
        </div>
      </main>
    </div>
  );
}
