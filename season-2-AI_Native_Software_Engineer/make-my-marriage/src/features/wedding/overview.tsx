"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "@fontsource-variable/playfair-display";
import { useState, useEffect, useRef } from "react";
import {
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  Globe,
  MapPin,
  NotebookPen,
  ShieldCheck,
  ClipboardCheck,
} from "lucide-react";
import type { PublicUser } from "@/lib/contracts/auth";
import {
  countries,
  weddingTag,
  weddingPatch,
  type WeddingData,
} from "@/lib/contracts/wedding";
import { countdown } from "./countdown";
import { Navigation } from "./navigation";
import { useHydrated } from "./use-hydrated";
import styles from "./overview.module.css";

type Props = {
  user: PublicUser;
  initial: WeddingData;
  status: string | null;
  eventCount: number;
  progress?: React.ReactNode;
};
function Countdown({ wedding }: { wedding: WeddingData }) {
  const [now, setNow] = useState<Date>();
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className={styles.badge}>
      <CalendarDays size={14} className="sm:hidden" />
      <span className="hidden size-2 rounded-full bg-primary sm:block" />
      <span suppressHydrationWarning>
        {countdown(wedding.weddingDate, wedding.timezone, now)}
      </span>
    </span>
  );
}
export function Overview({
  user,
  initial,
  status,
  eventCount,
  progress,
}: Props) {
  const hydrated = useHydrated();
  const router = useRouter();
  const [wedding, setWedding] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [issues, setIssues] = useState<Record<string, string>>({});
  const pendingFocus = useRef<HTMLFormElement | null>(null);
  useEffect(() => {
    const form = pendingFocus.current;
    if (!form || saving) return;
    pendingFocus.current = null;
    const first = form.querySelector<HTMLElement>('[aria-invalid="true"]');
    const more = form.querySelector("details");
    if (first && !first.getClientRects().length && more) more.open = true;
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "center" });
  }, [issues, saving]);
  const [error, setError] = useState("");
  const [length, setLength] = useState(initial.description?.length ?? 0);
  const { location, name, weddingDate } = wedding;
  const savedCountry = location.country;
  const knownCountry = savedCountry && Object.hasOwn(countries, savedCountry);
  const place = [
    location.city,
    location.state,
    knownCountry
      ? countries[savedCountry as keyof typeof countries]
      : savedCountry,
  ]
    .filter(Boolean)
    .join(", ");
  const date = new Date(weddingDate);
  const formatted = (month: "long" | "short") =>
    date.toLocaleDateString("en-GB", {
      day: "numeric",
      month,
      year: "numeric",
      timeZone: "UTC",
    });
  const fields = [
    ["brideName", "Bride's Name", wedding.brideName, 120],
    ["groomName", "Groom's Name", wedding.groomName, 120],
    ["name", "Wedding Name", name, 260],
    ["weddingDate", "Wedding Date", weddingDate, 10],
  ] as const;
  function validationProps(key: string) {
    return {
      "aria-invalid": issues[key] ? true : undefined,
      "aria-describedby": issues[key] ? "error-" + key : undefined,
    };
  }
  function feedback(key: string) {
    return (
      issues[key] && (
        <small
          role="alert"
          id={"error-" + key}
          className="mt-1 block text-destructive"
        >
          {issues[key]}
        </small>
      )
    );
  }
  function readPatch(form: HTMLFormElement) {
    const values = new FormData(form);
    const read = (key: string) => String(values.get(key) ?? "").trim();
    const locationChanges: Record<string, string | null> = {};
    for (const key of ["city", "state", "country", "venueName"] as const) {
      const next = read(key);
      if (next !== (location[key] ?? ""))
        locationChanges[key] = key === "city" ? next : next || null;
    }
    const patch = {
      brideName: read("brideName"),
      groomName: read("groomName"),
      name: read("name"),
      weddingDate: read("weddingDate"),
      description: read("description"),
      location: Object.keys(locationChanges).length
        ? locationChanges
        : undefined,
    };
    return weddingPatch.safeParse(patch);
  }
  function validateField(form: HTMLFormElement, key: string) {
    if (form.querySelector("fieldset:disabled")) return;
    const result = readPatch(form);
    const issue = result.error?.issues.find((item) => item.path.at(-1) === key);
    setIssues((previous) => ({ ...previous, [key]: issue?.message ?? "" }));
  }
  function showIssues(
    form: HTMLFormElement,
    details: { field: string; message: string }[],
  ) {
    const messages: Record<string, string> = {};
    for (const { field, message } of details) {
      const key = field.split(".").pop();
      if (key && form.elements.namedItem(key)) messages[key] ??= message;
    }
    setIssues(messages);
    if (!Object.keys(messages).length) {
      setError("Check the wedding details and try again.");
      return;
    }
    pendingFocus.current = form;
  }
  async function save(form: HTMLFormElement) {
    if (saving) return;
    setNotice("");
    setError("");
    const parsed = readPatch(form);
    if (!parsed.success) {
      showIssues(
        form,
        parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      );
      return;
    }
    setIssues({});
    setSaving(true);
    try {
      const response = await fetch("/api/v1/wedding", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "If-Match": weddingTag(wedding),
        },
        body: JSON.stringify(parsed.data),
      });
      if (response.status === 401)
        return window.location.replace("/access-check");
      if (response.status === 412) {
        setError(
          "This wedding changed in another tab. Reload the page to see the latest details before editing again.",
        );
        return;
      }
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 400 && result.error?.details?.length)
          showIssues(form, result.error.details);
        else setError("Couldn’t save your changes. Please try again.");
        return;
      }
      setWedding(result.data);
      if (wedding.timezone !== result.data.timezone) router.refresh();
      setLength(result.data.description?.length ?? 0);
      setNotice("Wedding details saved");
    } catch {
      setError(
        "Couldn’t save your changes. Check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <div id="overview" className={styles.layout}>
      <Navigation
        user={user}
        name={name}
        summary={formatted("long") + ", " + place}
      />
      <main className={styles.main}>
        <div className="flex items-center justify-between gap-3 sm:items-end">
          <div>
            <h1>Wedding Overview</h1>
            <p className="mt-1 hidden text-muted-foreground sm:block">
              Manage your core wedding details, countdown, and public cover.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <button
              disabled
              className="hidden rounded-lg border bg-white px-4 py-2.5 md:block"
            >
              Preview Website
            </button>
            <button
              form="details"
              type="submit"
              disabled={!hydrated || saving}
              className="flex cursor-pointer items-center gap-1 rounded-lg bg-primary px-3 py-2.5 text-xs font-medium text-white shadow-sm hover:bg-[#562135] sm:px-5 sm:text-sm"
            >
              <Check className="sm:hidden" size={15} />
              {saving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </div>
        {error && (
          <div role="alert" className={styles.saveError}>
            <span>{error}</span>
            <button
              type="button"
              aria-label="Dismiss save error"
              onClick={() => setError("")}
            >
              ×
            </button>
          </div>
        )}
        <section className={styles.hero}>
          <div className={styles.cover}>
            <Countdown wedding={wedding} />
          </div>
          <div className={styles.caption}>
            <div className="min-w-0">
              <h2>{name}</h2>
              <p className="mt-1 flex items-center gap-2">
                <MapPin className="shrink-0 text-primary sm:hidden" size={16} />
                <CalendarDays className="hidden shrink-0 sm:block" size={18} />
                <span>
                  <span className="sm:hidden">{formatted("short")}</span>
                  <span className="hidden sm:inline">
                    {formatted("long")}
                  </span>{" "}
                  · {place}
                </span>
              </p>
            </div>
            <button
              disabled
              className="hidden shrink-0 items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm text-foreground sm:flex"
            >
              <Camera size={16} />
              Change Cover
            </button>
          </div>
        </section>
        {progress}
        <form
          id="details"
          method="post"
          key={wedding.revision}
          className={styles.grid}
          noValidate
          onBlur={(e) => {
            const field = e.target;
            if (
              field instanceof HTMLInputElement ||
              field instanceof HTMLSelectElement ||
              field instanceof HTMLTextAreaElement
            )
              validateField(e.currentTarget, field.name);
          }}
          onChange={(e) => {
            const field = e.target;
            if (
              (field instanceof HTMLInputElement ||
                field instanceof HTMLSelectElement ||
                field instanceof HTMLTextAreaElement) &&
              issues[field.name]
            )
              validateField(e.currentTarget, field.name);
            setNotice("");
            setError("");
          }}
          onSubmit={(e) => {
            e.preventDefault();
            void save(e.currentTarget);
          }}
        >
          <fieldset disabled={saving} className={styles.card}>
            <h3>
              Couple &amp; Event Details <NotebookPen />
            </h3>
            <p className="mt-1 hidden text-muted-foreground sm:block">
              Core information displayed across your invitations and wedding
              website.
            </p>
            <div className={styles.fields}>
              {fields.map(([key, label, value, max]) => (
                <label key={key}>
                  {label}
                  <input
                    required
                    {...validationProps(key)}
                    name={key}
                    type={key === "weddingDate" ? "date" : "text"}
                    defaultValue={value}
                    maxLength={max}
                  />
                  {feedback(key)}
                </label>
              ))}
              <details className={styles.more}>
                <summary>More location details</summary>
              </details>
              <label>
                Country
                <select
                  {...validationProps("country")}
                  name="country"
                  defaultValue={location.country ?? ""}
                >
                  <option value="">Select country</option>
                  {savedCountry && !knownCountry && (
                    <option value={savedCountry}>{savedCountry}</option>
                  )}
                  {Object.entries(countries).map(([code, country]) => (
                    <option value={code} key={code}>
                      {country}
                    </option>
                  ))}
                </select>
                {feedback("country")}
              </label>
              <label>
                State
                <input
                  {...validationProps("state")}
                  name="state"
                  maxLength={120}
                  defaultValue={location.state}
                />
                {feedback("state")}
              </label>
              <label className={styles.city}>
                <span className="sm:hidden">Location</span>
                <span className="hidden sm:inline">City</span>
                <input
                  required
                  {...validationProps("city")}
                  name="city"
                  maxLength={200}
                  defaultValue={location.city}
                />
                {feedback("city")}
              </label>
              <label>
                Venue
                <input
                  {...validationProps("venueName")}
                  name="venueName"
                  maxLength={200}
                  defaultValue={location.venueName}
                />
                {feedback("venueName")}
              </label>
            </div>
          </fieldset>
          <div className="grid min-w-0 gap-6">
            <fieldset disabled={saving} className={styles.card}>
              <h3>
                Wedding Story &amp; Welcome Note <BookOpen />
              </h3>
              <p className="mt-1 hidden text-muted-foreground sm:block">
                A warm message for your guests.
              </p>
              <label className="mt-4 block">
                Welcome Message for Guests
                <textarea
                  {...validationProps("description")}
                  name="description"
                  rows={5}
                  maxLength={1000}
                  defaultValue={wedding.description}
                  onChange={(e) => setLength(e.target.value.length)}
                />
                {feedback("description")}
              </label>
              <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                <span>Website publishing is unavailable</span>
                <span>{length} / 1000</span>
              </div>
            </fieldset>
            <section className={styles.card}>
              <h3>
                Quick Status <ShieldCheck />
              </h3>
              <div className={styles.status}>
                <p>
                  <Globe />
                  Wedding Website
                  <strong>
                    {status === "DRAFT"
                      ? "Draft"
                      : status === "PUBLISHED"
                        ? "Published"
                        : "Unavailable"}
                  </strong>
                </p>
                <p>
                  <ClipboardCheck />
                  RSVP Status<span>Unavailable</span>
                </p>
                <p>
                  <CalendarDays />
                  Total Events
                  <span>
                    <Link
                      href="/events"
                      className="font-semibold text-primary underline"
                      aria-label={eventCount + " events, view schedule"}
                    >
                      {eventCount}
                    </Link>
                  </span>
                </p>
              </div>
            </section>
          </div>
        </form>
        {notice && (
          <div
            role="status"
            className="fixed right-4 bottom-5 flex items-center gap-2 rounded-xl bg-foreground px-4 py-3 text-white shadow-lg"
          >
            <Check size={18} />
            {notice}
            <button
              type="button"
              className="ml-3 cursor-pointer"
              aria-label="Dismiss"
              onClick={() => setNotice("")}
            >
              ×
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
