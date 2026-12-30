"use client";
import { useMemo, useState, useRef, useEffect, type ReactNode } from "react";
import { weddingTag } from "@/lib/contracts/wedding";
import { saveEdit, type EventContext } from "./save-edit";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Globe, MapPin, Link2, Shirt } from "lucide-react";
import { sessionEnded } from "@/features/auth/session-sync";
import { useHydrated } from "@/features/wedding/use-hydrated";
import { eventForm, editDefaults } from "./event-form";
import { type EventData, type EventInput } from "@/lib/contracts/events";
import { Modal } from "./modal";
import { CoordinatorPicker } from "./coordinator-picker";
import { CoverField } from "./cover-field";
import { notifyEvent } from "./success";
import ui from "./manage.module.css";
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
export function CreateEvent({
  current: currentUser,
  initial,
  date,
  returnTo,
  event: latestEvent,
}: {
  returnTo: string;
  current: string;
  date?: string;
  initial: EventContext;
  event?: EventData;
}) {
  // React Hook Form retains its defaults across router.refresh(). Keep the
  // schedule and If-Match revision tied to that same snapshot.
  const [event] = useState(latestEvent);
  const [coordinatorId, setCoordinatorId] = useState(event?.coordinatorId);
  const [coverMediaId, setCover] = useState(event?.coverMediaId);
  const [coverPosition, setCoverPosition] = useState(event?.coverPosition);
  const framingChanged = coverPosition !== event?.coverPosition;
  const [uploading, setUploading] = useState(false);
  const coverChanged = coverMediaId !== event?.coverMediaId;
  const [unavailable, setUnavailable] = useState(false);
  const reassigned = coordinatorId !== event?.coordinatorId;
  const [rejected, setRejected] = useState(false);
  const [leave, setLeave] = useState<string | null>(null);
  const leaving = useRef(false);
  const [wedding, setWedding] = useState(initial);
  const { timezone } = wedding;
  const conflict =
    rejected ||
    (!!event &&
      (event.id !== latestEvent?.id ||
        event.revision !== latestEvent.revision ||
        wedding.id !== initial.id ||
        timezone !== initial.timezone));
  const review = !event && wedding.revision !== initial.revision;
  const reviewNote = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (review) reviewNote.current?.focus();
  }, [review, wedding]);
  const attempt = useRef<{ body: string; key: string } | null>(null);
  const hydrated = useHydrated();
  const schema = useMemo(() => eventForm(timezone, event), [timezone, event]);
  const {
    control,
    register,
    setValue,
    setError,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty: fieldsChanged },
  } = useForm({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: event ? editDefaults(event, timezone) : { date, end: "" },
  });
  const isDirty = fieldsChanged || reassigned || coverChanged || framingChanged;
  useEffect(() => {
    if (!event || !isDirty) return;
    function unload(e: BeforeUnloadEvent) {
      if (!leaving.current) e.preventDefault();
    }
    function endSession() {
      leaving.current = true;
    }
    function link(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        !(e.target instanceof Element)
      )
        return;
      const anchor = e.target.closest("a");
      if (!anchor || anchor.target === "_blank") return;
      e.preventDefault();
      setLeave(anchor.href);
    }
    window.addEventListener("beforeunload", unload);
    window.addEventListener(sessionEnded, endSession);
    document.addEventListener("click", link, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener(sessionEnded, endSession);
      document.removeEventListener("click", link, true);
    };
  }, [isDirty, event]);
  const name = useWatch({ control, name: "name" });
  const end = useWatch({ control, name: "end" });
  const submit = async (input: EventInput) => {
    if (unavailable || uploading) return;
    async function assignmentError(response: Response) {
      if (response.status !== 422) return false;
      const code = (await response.json()).error?.code;
      if (code === "COVER_UNAVAILABLE") {
        setError("root", {
          message:
            "This cover is unavailable. Upload it again or remove it before saving.",
        });
        return true;
      }
      if (code !== "COORDINATOR_UNAVAILABLE") return false;
      setUnavailable(true);
      return true;
    }
    try {
      if (event) {
        if (!isDirty || conflict) return;
        const result = await saveEdit(
          event,
          wedding,
          JSON.stringify({
            ...input,
            coordinatorId: reassigned ? (coordinatorId ?? null) : undefined,
            coverMediaId: coverChanged ? (coverMediaId ?? null) : undefined,
            coverPosition:
              framingChanged || coverChanged
                ? (coverPosition ?? null)
                : undefined,
            startsAt:
              input.startsAt === event.startsAt ? undefined : input.startsAt,
            endsAt:
              input.endsAt === event.endsAt
                ? undefined
                : (input.endsAt ?? null),
            dressCode: input.dressCode ?? null,
            description: input.description ?? null,
            location: {
              ...input.location,
              addressLine1: input.location.addressLine1 ?? null,
              mapsUrl: input.location.mapsUrl ?? null,
            },
          }),
        );
        if (await assignmentError(result)) return;
        if (result.status === 401) {
          leaving.current = true;
          return window.location.replace("/access-check");
        }
        if (
          result.status === 409 ||
          result.status === 412 ||
          result.status === 404
        ) {
          setRejected(true);
          return;
        }
        if (!result.ok) {
          setError("root", {
            message: "Couldn’t save your changes. Please try again.",
          });
          return;
        }
        leaving.current = true;
        notifyEvent(
          !reassigned ? "updated" : coordinatorId ? "assigned" : "unassigned",
        );
        window.location.replace(returnTo);
        return;
      }
      const body = JSON.stringify({
        ...input,
        coordinatorId,
        coverMediaId,
        coverPosition,
      });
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
      if (await assignmentError(response)) return;
      if (response.status === 401)
        return window.location.replace("/access-check");
      if (response.status === 412) {
        const latest = await fetch("/api/v1/wedding", { cache: "no-store" });
        if (latest.status === 401)
          return window.location.replace("/access-check");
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
        notifyEvent("created");
        window.location.replace(returnTo);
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
    <>
      {leave && (
        <Modal
          title="Discard changes?"
          description="You have unsaved changes. If you leave now, your changes will be lost."
          close={() => setLeave(null)}
        >
          <div className={ui.buttons}>
            <button data-safe onClick={() => setLeave(null)}>
              Keep Editing
            </button>
            <button
              className={ui.danger}
              onClick={() => {
                leaving.current = true;
                if (leave === window.location.href) window.location.reload();
                else window.location.assign(leave);
              }}
            >
              Discard Changes
            </button>
          </div>
        </Modal>
      )}
      {conflict && (
        <div role="alert" className={ui.warning}>
          The event or wedding details have changed. Reload to see the latest
          details. {isDirty && "Reloading will discard your unsaved changes. "}
          <button
            onClick={() => {
              if (isDirty) setLeave(window.location.href);
              else window.location.reload();
            }}
          >
            Reload Event
          </button>
        </div>
      )}
      <form
        method="post"
        noValidate
        className={styles.form}
        onSubmit={(event) => handleSubmit(submit)(event)}
      >
        <fieldset disabled={isSubmitting}>
          <CoverField
            value={coverMediaId}
            change={(id) => {
              setCover(id);
              setCoverPosition(undefined);
            }}
            position={coverPosition}
            setPosition={setCoverPosition}
            busy={uploading}
            uploading={setUploading}
            disabled={isSubmitting}
          />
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
                {...register("date", { deps: ["start", "end", "endDate"] })}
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
                <input type="time" {...register("end", { deps: "endDate" })} />
              </Field>
            </div>
            {event && end && (
              <Field
                label="End Date"
                optional
                error={errors.endDate?.message}
                hint="Leave blank if the event ends on the same day."
              >
                <input type="date" {...register("endDate", { deps: "end" })} />
              </Field>
            )}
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
            <CoordinatorPicker
              current={currentUser}
              value={coordinatorId}
              invalid={unavailable}
              onUnavailable={setUnavailable}
              onChange={(id) => {
                setCoordinatorId(id);
                setUnavailable(false);
              }}
            />
            <Field
              label="Dress Code"
              optional
              error={errors.dressCode?.message}
            >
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
          <p role="alert" className={ui.warning}>
            {errors.root.message}
          </p>
        )}
        <div className="mt-6 flex items-center justify-end gap-3 border-t pt-6">
          <a
            href={returnTo}
            className="rounded-lg border px-5 py-3 font-medium hover:bg-muted"
          >
            Cancel
          </a>
          <button
            type="submit"
            disabled={
              !hydrated ||
              isSubmitting ||
              uploading ||
              unavailable ||
              (!!event && (!isDirty || conflict))
            }
            className={styles.primary}
          >
            {event
              ? isSubmitting
                ? "Saving changes…"
                : "Save Changes"
              : isSubmitting
                ? "Creating…"
                : review
                  ? "Confirm and create event"
                  : "Create Event"}
          </button>
        </div>
      </form>
    </>
  );
}
