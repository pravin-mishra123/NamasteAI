"use client";
import { useMemo, useState, useRef, useEffect, type ReactNode } from "react";
import { weddingTag, type WeddingData } from "@/lib/contracts/wedding";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Globe, MapPin, Link2, Shirt } from "lucide-react";
import { finishAuthChange } from "@/features/auth/session-sync";
import { useHydrated } from "@/features/wedding/use-hydrated";
import { eventForm } from "./event-form";
import { zoneLabel } from "./time";
import styles from "./events.module.css";

function Field({
  label,
  children,
  optional,
  error,
  hint,
}: {
  label: string;
  children: ReactNode;
  optional?: boolean;
  error?: string;
  hint?: string;
}) {
  return (
    <label className={styles.field}>
      {label}{" "}
      {optional ? (
        <span className="font-normal text-muted-foreground">(optional)</span>
      ) : (
        <span className="text-primary">*</span>
      )}
      {children}
      {error && <small role="alert">{error}</small>}
      {hint && <small>{hint}</small>}
    </label>
  );
}

const suggestions = [
  "Roka",
  "Engagement",
  "Mehendi",
  "Haldi",
  "Sangeet",
  "Wedding",
  "Reception",
];
type EventContext = Pick<WeddingData, "id" | "timezone" | "revision">;
export function CreateEvent({ initial }: { initial: EventContext }) {
  const [wedding, setWedding] = useState(initial);
  const { timezone } = wedding;
  const review = wedding.revision !== initial.revision;
  const reviewNote = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (review) reviewNote.current?.focus();
  }, [review, wedding]);
  const attempt = useRef<{ body: string; key: string } | null>(null);
  const hydrated = useHydrated();
  const schema = useMemo(() => eventForm(timezone), [timezone]);
  const {
    control,
    register,
    setValue,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: { end: "" },
  });
  const name = useWatch({ control, name: "name" });
  const submit = async (input: import("@/lib/contracts/events").EventInput) => {
    try {
      const body = JSON.stringify(input);
      if (!attempt.current || attempt.current.body !== body) {
        attempt.current = { body, key: crypto.randomUUID() };
      }
      const response = await fetch("/api/v1/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": attempt.current.key,
          "If-Match": weddingTag(wedding),
        },
        body,
      });
      if (response.status === 401) return finishAuthChange("/login");
      if (response.status === 412) {
        const latest = await fetch("/api/v1/wedding", { cache: "no-store" });
        if (latest.status === 401) return finishAuthChange("/login");
        const current: EventContext | undefined = latest.ok
          ? (await latest.json()).data
          : undefined;
        if (!current || current.id !== initial.id) {
          setError("root", {
            message:
              "Wedding details changed. Reopen Events to check the current wedding before continuing.",
          });
          return;
        }
        setWedding({
          id: current.id,
          revision: current.revision,
          timezone: current.timezone,
        });
        attempt.current = null;
        return;
      }
      if (response.status === 409) {
        setError("root", {
          message:
            "This request conflicts with an earlier submission. Check the events list before creating another event.",
        });
        return;
      }
      if (response.status === 201) {
        try {
          sessionStorage.setItem("mmm:event-created", "1");
        } catch {
          /* Feedback is optional when storage is blocked. */
        }
        window.location.replace("/events");
        return;
      }
      setError("root", {
        message:
          response.status === 403
            ? "You need access to an active wedding to add events."
            : "Couldn’t save the event. Check your details and try again.",
      });
    } catch {
      setError("root", {
        message:
          "Couldn’t reach the server. Check your connection and try again.",
      });
    }
  };
  return (
    <form
      method="post"
      noValidate
      className={styles.form}
      onSubmit={(event) => handleSubmit(submit)(event)}
    >
      <fieldset disabled={isSubmitting}>
        <section>
          <h2>Event Details</h2>
          <div>
            <Field label="Event Name" error={errors.name?.message}>
              <input
                required
                autoComplete="off"
                maxLength={120}
                {...register("name")}
              />
            </Field>
            <div
              className={styles.chips}
              role="group"
              aria-label="Event suggestions"
            >
              {suggestions.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={name === value}
                  onClick={() =>
                    setValue("name", value, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                >
                  {value}
                </button>
              ))}
            </div>
            <small>Choose a suggestion or enter your own event name.</small>
          </div>
          <Field label="Event Date" error={errors.date?.message}>
            <input
              type="date"
              required
              {...register("date", { deps: ["start", "end"] })}
            />
          </Field>
          <div className={styles.pair}>
            <Field label="Start Time" error={errors.start?.message}>
              <input
                type="time"
                required
                {...register("start", { deps: "end" })}
              />
            </Field>
            <Field label="End Time" optional error={errors.end?.message}>
              <input type="time" {...register("end")} />
            </Field>
          </div>
          <p className={styles.zone}>
            <Globe size={16} className="shrink-0" />
            All times are in your wedding time zone: {zoneLabel(timezone)}.
          </p>
        </section>
        <section>
          <h2>Venue &amp; Location</h2>
          <div className={styles.pair}>
            <Field
              label="Venue Name"
              error={errors.location?.venueName?.message}
            >
              <input
                required
                maxLength={200}
                {...register("location.venueName")}
              />
            </Field>
            <Field
              label="City / Location"
              error={errors.location?.city?.message}
            >
              <span className={styles.icon}>
                <MapPin />
                <input
                  required
                  maxLength={200}
                  {...register("location.city")}
                />
              </span>
            </Field>
          </div>
          <Field
            label="Address"
            optional
            error={errors.location?.addressLine1?.message}
          >
            <textarea
              rows={2}
              maxLength={500}
              {...register("location.addressLine1")}
            />
          </Field>
          <Field
            label="Google Maps Link"
            optional
            hint="Paste a Google Maps link to help guests find the venue."
            error={errors.location?.mapsUrl?.message}
          >
            <span className={styles.icon}>
              <Link2 />
              <input
                type="url"
                maxLength={2048}
                {...register("location.mapsUrl")}
              />
            </span>
          </Field>
        </section>
        <section>
          <h2>Additional Details</h2>
          <Field label="Dress Code" optional error={errors.dressCode?.message}>
            <span className={styles.icon}>
              <Shirt />
              <input
                placeholder="e.g. Traditional Indian, Pastel Shades"
                maxLength={200}
                {...register("dressCode")}
              />
            </span>
          </Field>
          <Field
            label="Event Description"
            optional
            error={errors.description?.message}
          >
            <textarea
              rows={4}
              placeholder="Share a few details about this celebration..."
              maxLength={2000}
              {...register("description")}
            />
          </Field>
        </section>
      </fieldset>
      {review && (
        <p
          ref={reviewNote}
          tabIndex={-1}
          role="alert"
          className="mt-4 scroll-mt-24 rounded-lg bg-secondary p-4 text-primary"
        >
          Wedding details changed. Review the date and times in{" "}
          {zoneLabel(timezone)} before confirming.
        </p>
      )}
      {errors.root && (
        <p role="alert" className="mt-4 text-destructive">
          {errors.root.message}
        </p>
      )}
      <div className="mt-6 flex items-center justify-end gap-3 border-t pt-6">
        <a
          href="/events"
          className="rounded-lg border px-5 py-3 font-medium hover:bg-muted"
        >
          Cancel
        </a>
        <button
          type="submit"
          disabled={!hydrated || isSubmitting}
          className={styles.primary}
        >
          {isSubmitting
            ? "Creating…"
            : review
              ? "Confirm and create event"
              : "Create Event"}
        </button>
      </div>
    </form>
  );
}
