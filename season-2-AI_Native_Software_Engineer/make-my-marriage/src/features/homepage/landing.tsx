import Link from "next/link";
import { ArrowRight, Check, Plus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MobileMenu } from "./menu";
import { links, faq } from "./content";

function Brand() {
  return (
    <a href="#top" className="flex items-center gap-2.5">
      <svg
        aria-hidden="true"
        width="41"
        height="40"
        viewBox="0 0 42 40"
        fill="none"
        strokeWidth="1.8"
      >
        <circle cx="14" cy="23" r="11.5" stroke="#702d43" />
        <circle cx="28" cy="23" r="11.5" stroke="#b08a52" />
        <path
          d="M21 1Q22 7 27 7Q22 8 21 14Q20 8 15 7Q20 7 21 1"
          fill="#ac8348"
        />
      </svg>
      <span className="display text-[1.24rem] font-semibold sm:text-[1.4rem]">
        Make My Marriage
      </span>
    </a>
  );
}

function Start() {
  return (
    <Button asChild className="h-12 px-7 hover:bg-[#54172d]">
      <Link href="/signup">
        Start planning <ArrowRight aria-hidden />
      </Link>
    </Button>
  );
}

export function Navigation() {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur-md">
      <div className="wrap flex h-16 items-center justify-between lg:h-[74px]">
        <Brand />
        <nav
          aria-label="Main navigation"
          className="hidden gap-8 text-sm text-muted-foreground lg:flex"
        >
          {links.map(([label, url]) => (
            <a
              className="hover:text-primary hover:underline underline-offset-4"
              key={url}
              href={url}
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-6 text-sm font-medium lg:flex">
          <Link href="/login" className="hover:text-primary">
            Sign in
          </Link>
          <Button asChild className="h-10 px-5">
            <Link href="/signup">Get started</Link>
          </Button>
        </div>
        <MobileMenu />
      </div>
    </header>
  );
}

export function Hero() {
  return (
    <section className="wrap pt-12 pb-10 sm:pt-16 sm:pb-14 sm:text-center lg:pt-20">
      <p className="eyebrow mb-5 flex items-center gap-3 max-sm:text-[10px] max-sm:tracking-[.1em] sm:justify-center before:hidden before:h-px before:w-10 before:bg-[#c8ac84] sm:before:block after:hidden after:h-px after:w-10 after:bg-[#c8ac84] sm:after:block">
        The modern way to plan your wedding
      </p>
      <h1 className="text-[clamp(1.95rem,9.9vw,3rem)] sm:text-[clamp(3rem,6.1vw,4.75rem)]">
        Your entire wedding.
        <br />
        <em>Beautifully organized.</em>
      </h1>
      <p className="mx-auto mt-6 max-w-[39rem] text-base leading-relaxed text-pretty text-muted-foreground sm:text-[1.05rem]">
        From the first guest list to the final celebration, plan every event,
        share tasks and track expenses with your family in one wedding
        workspace.
      </p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Start />
        <Button variant="outline" asChild className="h-12 bg-white px-7">
          <a href="#features">Explore features</a>
        </Button>
      </div>
    </section>
  );
}

function SampleStats() {
  return (
    <aside className="wrap border-y py-6 text-center">
      <p className="mb-4 text-xs text-muted-foreground">
        Illustrative figures only · Sample data
      </p>
      <dl className="mx-auto grid max-w-3xl grid-cols-3 divide-x">
        {[
          ["Couples", "4,000+"],
          ["Rating", "4.9/5"],
          ["Uptime", "99.9%"],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse gap-1">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="display text-2xl text-primary sm:text-3xl">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

export function Closing() {
  return (
    <>
      <section id="how-it-works" className="band bg-muted">
        <div className="wrap">
          <div className="intro">
            <p className="eyebrow mb-4">How it works</p>
            <h2>Three steps to a beautifully planned wedding.</h2>
          </div>
          <ol className="tiles">
            {[
              [
                "Create your wedding",
                "Add your names, wedding date and location to set up your shared workspace.",
              ],
              [
                "Bring everyone together",
                "Invite your family to help, add the ceremonies and give each task an owner.",
              ],
              [
                "Share the celebration",
                "Send personal invitations and see who’s coming to each event. Share your photos afterwards.",
              ],
            ].map(([title, body], i) => (
              <li key={title} className="panel">
                <span className="eyebrow">Step 0{i + 1}</span>
                <h3 className="display mt-4 text-2xl">{title}</h3>
                <p className="copy">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="band wrap text-center">
        <ShieldCheck className="mx-auto mb-5 size-9 text-primary" aria-hidden />
        <h2>
          Your wedding. Your memories. <em>Your space.</em>
        </h2>
        <p className="copy mx-auto max-w-2xl">
          Choose who helps plan your wedding, which events appear on your
          website and what guests can do in your gallery. Revoke shared links
          whenever you need to.
        </p>
      </section>
      {process.env.NODE_ENV === "development" && <SampleStats />}
      <section className="band wrap text-center" id="get-started">
        <div className="intro">
          <p className="eyebrow mb-4">Getting started</p>
          <h2>Big celebrations. Small steps.</h2>
          <p className="copy">
            Start with your wedding date. Add the details as your plans take
            shape.
          </p>
        </div>
        <ul className="mx-auto mb-8 grid max-w-4xl grid-cols-2 gap-4 rounded-2xl border bg-white p-6 text-left text-sm sm:grid-cols-4">
          {[
            "Events",
            "Guest lists",
            "Household RSVPs",
            "Tasks",
            "Expenses",
            "Vendors",
            "Wedding website",
            "Photo sharing",
          ].map((label) => (
            <li className="flex items-center gap-2" key={label}>
              <Check aria-hidden className="size-4 shrink-0 text-primary" />
              {label}
            </li>
          ))}
        </ul>
        <Start />
      </section>
      <section className="band bg-muted" id="faq">
        <div className="wrap">
          <div className="intro">
            <p className="eyebrow mb-4">Frequently asked questions</p>
            <h2>A few things you might be wondering.</h2>
          </div>
          <div className="mx-auto max-w-3xl divide-y border-y">
            {faq.map(([q, a]) => (
              <details className="group" key={q}>
                <summary className="flex list-none items-center justify-between gap-5 py-5 font-medium hover:text-primary">
                  {q}
                  <Plus
                    aria-hidden
                    className="size-5 shrink-0 text-primary transition-transform group-open:rotate-45"
                  />
                </summary>
                <p className="max-w-2xl pb-6 leading-relaxed text-muted-foreground">
                  {a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <section className="band bg-secondary text-center">
        <div className="wrap">
          <p className="eyebrow mb-5">Beautiful beginnings</p>
          <h2 className="mb-8">
            Less planning chaos.
            <br />
            <em>More happily ever after.</em>
          </h2>
          <Start />
        </div>
      </section>
    </>
  );
}

export function Footer() {
  return (
    <footer className="wrap py-12 text-sm">
      <div className="flex flex-wrap justify-between gap-10">
        <div>
          <Brand />
          <p className="mt-3 text-muted-foreground">
            Your wedding. Your people. One platform.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-14 gap-y-8">
          {(
            [
              ["Product", links],
              [
                "Explore",
                [
                  ["Sample workspace", "#workspace"],
                  ["Invitations", "#invitations"],
                  ["Gallery", "#gallery"],
                ],
              ],
              [
                "Account",
                [
                  ["Sign in", "/login"],
                  ["Create an account", "/signup"],
                ],
              ],
            ] as const
          ).map(([title, items]) => (
            <div key={title}>
              <p className="mb-3 font-semibold">{title}</p>
              {items.map(([label, url]) => (
                <Link
                  className="block py-1.5 text-muted-foreground hover:text-primary"
                  key={url}
                  href={url}
                >
                  {label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </div>
      <p className="mt-10 border-t pt-6 text-xs text-muted-foreground">
        © {new Date().getFullYear()} Make My Marriage
      </p>
    </footer>
  );
}
