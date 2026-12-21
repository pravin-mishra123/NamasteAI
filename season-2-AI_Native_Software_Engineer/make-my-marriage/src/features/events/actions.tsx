"use client";
import { useRef, useState } from "react";
import { DropdownMenu } from "radix-ui";
import {
  EllipsisVertical,
  Trash2,
  Pencil,
  CalendarX,
  CalendarCheck,
  TriangleAlert,
} from "lucide-react";
import { eventTag, type EventData } from "@/lib/contracts/events";
import { finishAuthChange } from "@/features/auth/session-sync";
import { Modal } from "./modal";
import { eventPath } from "./calendar-links";
import { eventTimes } from "./time";
import { notifyEvent } from "./success";
import styles from "./manage.module.css";

const names: Record<string, string> = {
  tasks: "Tasks",
  expenses: "Expenses",
  vendors: "Vendors",
  guests: "Guests",
  websites: "Wedding websites",
  albums: "Albums",
  liveStreams: "Live streams",
};
const dialogs = {
  cancel: {
    title: "Cancel this event?",
    description:
      "This removes the event from active attendance counts and keeps its details and linked records. You can reactivate it before it ends.",
    confirm: "Cancel Event",
  },
  reactivate: {
    title: "Reactivate this event?",
    description:
      "This returns the event to the active schedule with its existing date, time and linked records. It will remain unpublished.",
    confirm: "Reactivate Event",
  },
  delete: {
    title: "Delete this event?",
    description: "This will permanently delete the event and its details.",
    confirm: "Delete Event",
  },
  blocked: {
    title: "This event can’t be deleted",
    description: "This event is linked to other wedding records.",
    confirm: "Cancel Event Instead",
  },
};
type Action = keyof typeof dialogs;
export function EventActions({
  event,
  timezone,
  revision,
  details = false,
  backHref = "/events",
}: {
  backHref?: string;
  event: EventData;
  timezone: string;
  revision: number;
  details?: boolean;
}) {
  const [action, setAction] = useState<Action | null>(null);
  const [links, setLinks] = useState<{ field: string; message: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const upcoming = event.status === "UPCOMING";
  const restoring = action === "reactivate";
  const deleting = action === "delete",
    blocked = action === "blocked";
  const { date, range } = eventTimes(event, timezone);
  function close() {
    setAction(null);
    setError("");
    trigger.current?.focus();
  }
  async function confirm() {
    if (blocked) {
      setAction("cancel");
      return;
    }
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/events/" + event.id, {
        method: deleting ? "DELETE" : "PATCH",
        headers: {
          "Content-Type": "application/json",
          "If-Match": eventTag(event, revision),
        },
        body: deleting
          ? undefined
          : JSON.stringify({ status: restoring ? "UPCOMING" : "CANCELLED" }),
      });
      if (response.status === 401) return finishAuthChange("/login");
      if (response.status === 409 && deleting) {
        const result = await response.json();
        if (result.error?.code === "EVENT_LINKED") {
          setLinks(result.error.details);
          setAction("blocked");
          return;
        }
      }
      if (!response.ok) {
        setError(
          response.status === 409 ||
            response.status === 412 ||
            response.status === 404
            ? "The event or wedding changed. Reload the page before continuing."
            : "Couldn’t complete this action. Please try again.",
        );
        return;
      }
      notifyEvent(
        deleting ? "deleted" : restoring ? "reactivated" : "cancelled",
      );
      window.location.replace(
        details
          ? deleting
            ? backHref
            : eventPath(backHref, event.id)
          : window.location.href,
      );
    } catch {
      setError(
        "Couldn’t reach the server. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          ref={trigger}
          aria-label={"Actions for " + event.name}
          className={styles.trigger}
        >
          <EllipsisVertical size={20} />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={5}
            collisionPadding={12}
            className={styles.menu}
            onCloseAutoFocus={(e) => {
              if (action) e.preventDefault();
            }}
          >
            {!details && upcoming && (
              <DropdownMenu.Item asChild>
                <a href={eventPath(backHref, event.id + "/edit")}>
                  <Pencil />
                  Edit event
                </a>
              </DropdownMenu.Item>
            )}
            {event.canReactivate && (
              <DropdownMenu.Item
                className="text-primary"
                onSelect={() => setAction("reactivate")}
              >
                <CalendarCheck /> Reactivate event
              </DropdownMenu.Item>
            )}
            {upcoming && (
              <DropdownMenu.Item
                className="text-amber-800"
                onSelect={() => setAction("cancel")}
              >
                <CalendarX />
                Cancel event
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Item
              className="border-t text-destructive"
              onSelect={() => setAction("delete")}
            >
              <Trash2 />
              Delete event
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {action && (
        <Modal
          key={action}
          close={close}
          busy={busy}
          icon={
            blocked ? (
              <TriangleAlert />
            ) : deleting ? (
              <Trash2 className="text-destructive" />
            ) : restoring ? (
              <CalendarCheck />
            ) : (
              <CalendarX />
            )
          }
          title={dialogs[action].title}
          description={dialogs[action].description}
        >
          <div className={styles.recap}>
            <strong>{event.name}</strong>
            {blocked ? (
              links.map((link) => (
                <p key={link.field}>
                  {names[link.field] ?? link.field}
                  <b>{link.message}</b>
                </p>
              ))
            ) : (
              <>
                <p>
                  Date<span>{date}</span>
                </p>
                <p>
                  Time<span>{range}</span>
                </p>
                <p>
                  Venue
                  <span>
                    {event.location.venueName}, {event.location.city}
                  </span>
                </p>
              </>
            )}
          </div>
          {deleting && (
            <p className="flex items-center gap-2 font-medium text-destructive">
              <TriangleAlert size={17} />
              This action cannot be undone.
            </p>
          )}
          {blocked && upcoming && (
            <p>
              You can cancel this event instead to preserve its existing
              records.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-3 text-destructive">
              {error}
            </p>
          )}
          <div className={styles.buttons}>
            <button data-safe disabled={busy} onClick={close}>
              {blocked ? "Close" : restoring ? "Keep Cancelled" : "Keep Event"}
            </button>
            {(!blocked || upcoming) && (
              <button
                disabled={busy}
                className={deleting ? styles.danger : styles.confirm}
                onClick={confirm}
              >
                {busy ? "Processing…" : dialogs[action].confirm}
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
