import { useRef, useState } from "react";
import {
  ShieldCheck,
  ShieldMinus,
  UserPlus,
  MailCheck,
  CircleCheck,
  Ban,
  Info,
  ArrowRight,
  LoaderCircle,
} from "lucide-react";
import { membershipTag, type Member } from "@/lib/contracts/organizers";
import { Modal } from "../events/modal";
import ui from "../events/manage.module.css";
import s from "./team.module.css";

export function RoleDialog({
  member,
  close,
  done,
}: {
  member: Member;
  close: () => void;
  done: (updated: boolean) => void;
}) {
  const promote = member.role === "MANAGER";
  const action = promote ? "Promote to Admin" : "Demote to Manager";
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState<"limit" | "changed" | "denied" | null>(
    null,
  );
  const [error, setError] = useState("");
  const sending = useRef(false);
  async function submit() {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/organizers/" + member.id, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "If-Match": membershipTag(member.joinedAt, member.roleRevision),
        },
        body: JSON.stringify({ role: promote ? "ADMIN" : "MANAGER" }),
      });
      switch (response.status) {
        case 204:
          return done(true);
        case 401:
          return window.location.replace("/access-check");
        case 403:
          return setIssue("denied");
        case 409:
          return setIssue("limit");
        case 404:
        case 412:
          return setIssue("changed");
        case 429:
          return setError(
            "Too many requests. Please wait a minute and try again.",
          );
        default:
          throw new Error();
      }
    } catch {
      setError(
        "We couldn’t update this organizer’s role. Please check your connection and try again.",
      );
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  if (issue) {
    const limit = issue === "limit";
    return (
      <Modal
        className={s.dialog}
        close={() => done(false)}
        icon={<Info />}
        title={
          limit
            ? "Co-Admin already assigned"
            : issue === "denied"
              ? "Your permissions have changed"
              : "Organizer list updated"
        }
        description={
          limit
            ? "This wedding already has a Co-Admin. Demote the current Co-Admin before promoting another Manager."
            : issue === "denied"
              ? "Only the Wedding Creator can change organizer roles."
              : "This organizer’s role or membership has changed. Refresh the list to see the latest information."
        }
      >
        <div className={ui.buttons}>
          {limit && (
            <button data-safe onClick={() => done(false)}>
              Cancel
            </button>
          )}
          <button className={ui.confirm} onClick={() => done(false)}>
            Refresh organizers
          </button>
        </div>
      </Modal>
    );
  }
  const manager = <span className={s.manager}>Manager</span>,
    admin = <span className={s.admin}>Co-Admin</span>;
  return (
    <Modal
      className={s.dialog + " " + s.roleDialog}
      close={close}
      busy={busy}
      title={action + "?"}
      icon={promote ? <ShieldCheck /> : <ShieldMinus />}
      description={
        promote
          ? "Are you sure you want to promote " +
            member.name +
            " to Co-Admin for this wedding?"
          : member.name +
            " will remain part of your wedding planning team as a Manager."
      }
    >
      <div className="mt-4 rounded-xl border bg-[#fbf9f6] p-4">
        <div className={s.identity}>
          <span className={s.avatar}>
            {member.name
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => Array.from(w)[0])
              .join("")
              .toUpperCase()}
          </span>
          <div className="min-w-0">
            <strong>{member.name}</strong>
            <p className="text-muted-foreground">{member.email}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-3 border-t pt-3">
          {promote ? manager : admin}
          <ArrowRight size={16} />
          {promote ? admin : manager}
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3">
          {error}
        </p>
      ) : (
        <>
          <div className={s.changes}>
            <strong>What will change</strong>
            <p>
              <UserPlus />
              {promote
                ? "Can invite and remove Managers."
                : "Can no longer invite or remove Managers."}
            </p>
            <p>
              <MailCheck />
              {promote
                ? "Can resend and revoke pending invitations."
                : "Can no longer manage pending invitations."}
            </p>
            <p>
              <CircleCheck />
              Retains access to wedding details and events.
            </p>
            <p>
              {promote ? <Ban /> : <ShieldCheck />}
              {promote
                ? "Cannot change organizer roles or delete the wedding."
                : "Existing wedding information will remain unchanged."}
            </p>
          </div>
          <div className={s.note}>
            <Info size={17} />
            {promote
              ? "Only one Co-Admin is allowed per wedding. You can change this role later."
              : "You can promote another Manager to Co-Admin after this change."}
          </div>
        </>
      )}
      <div className={ui.buttons}>
        <button data-safe disabled={busy} onClick={close}>
          Cancel
        </button>
        <button
          className={
            (promote ? ui.confirm : s.demote) +
            " flex items-center justify-center gap-2"
          }
          disabled={busy}
          onClick={submit}
        >
          {busy && <LoaderCircle size={16} className="animate-spin" />}
          {busy
            ? promote
              ? "Promoting…"
              : "Demoting…"
            : error
              ? "Try Again"
              : action}
        </button>
      </div>
    </Modal>
  );
}
