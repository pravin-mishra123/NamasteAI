import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  UserPlus,
  User,
  Mail,
  UserMinus,
  MailPlus,
  Send,
  CircleCheck,
  Ban,
  Info,
  LoaderCircle,
} from "lucide-react";
import { inviteInput, type Invite } from "@/lib/contracts/organizers";
import { Modal } from "../events/modal";
import ui from "../events/manage.module.css";
import s from "./team.module.css";
export type Task =
  { kind: "create" } | { kind: "resend" | "revoke"; invite: Invite };
type Errors = { name?: string; email?: string; message?: string };
export function InviteDialog({
  task,
  date,
  close,
  done,
}: {
  task: Task;
  date: Intl.DateTimeFormat;
  close: () => void;
  done: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [changed, setChanged] = useState(false);
  const key = useRef("");
  const revoke = task.kind === "revoke";
  const invite = task.kind === "create" ? null : task.invite;
  if (changed)
    return (
      <Modal
        title="Invitation status changed"
        description="This invitation is no longer pending. Refresh the organizer list to see the latest information."
        icon={<Info />}
        close={() => done("")}
      >
        <button className={s.primary + " mt-6"} onClick={() => done("")}>
          Refresh List
        </button>
      </Modal>
    );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const parsed = invite
      ? null
      : inviteInput.safeParse(Object.fromEntries(new FormData(form)));
    if (parsed && !parsed.success) {
      const fields = parsed.error.flatten().fieldErrors;
      setErrors({ name: fields.name?.[0], email: fields.email?.[0] });
      form
        .querySelector<HTMLInputElement>(
          fields.name ? "[name=name]" : "[name=email]",
        )
        ?.focus();
      return;
    }
    setErrors({});
    setBusy(true);
    const base = "/api/v1/organizers/invitations";
    const path = invite
      ? base + "/" + invite.id + (revoke ? "" : "/resend")
      : base;
    try {
      key.current ||= crypto.randomUUID();
      const res = await fetch(path, {
        method: revoke ? "DELETE" : "POST",
        headers: invite
          ? { "Idempotency-Key": key.current }
          : { "Content-Type": "application/json" },
        body: parsed ? JSON.stringify(parsed.data) : undefined,
      });
      if (res.status === 401) {
        window.location.replace("/access-check");
        return;
      }
      if (res.status === 403) router.refresh();
      if (res.ok) {
        done(
          invite
            ? revoke
              ? "Invitation revoked successfully."
              : "Invitation resend requested for " + invite.name + "."
            : "Invitation created for " + parsed?.data.name + ".",
        );
        return;
      }
      if (invite && (res.status === 409 || res.status === 404)) {
        setChanged(true);
        return;
      }
      const result = await res.json();
      if (res.status === 409) setErrors({ email: result.error.message });
      else setErrors({ message: result.error.message });
    } catch {
      setErrors({
        message:
          "We couldn’t " +
          (revoke ? "revoke" : invite ? "resend" : "send") +
          " the invitation. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }
  const title = !invite
    ? "Invite a Manager"
    : revoke
      ? "Revoke invitation?"
      : "Resend invitation?";
  const description = !invite
    ? "Invite someone you trust to help manage your wedding plans."
    : revoke
      ? invite.name +
        " will no longer be able to join your wedding workspace using this invitation."
      : "Send another wedding organizer invitation to " + invite.name + ".";
  return (
    <Modal
      className={s.dialog}
      title={title}
      description={description}
      close={close}
      busy={busy}
      icon={
        !invite ? (
          <UserPlus />
        ) : revoke ? (
          <UserMinus className="text-destructive" />
        ) : (
          <MailPlus />
        )
      }
    >
      <form method="post" noValidate onSubmit={submit}>
        {invite ? (
          <>
            <div className={ui.recap}>
              <strong>{invite.name}</strong>
              <p>{invite.email}</p>
              <p>
                Role<span>Manager</span>
              </p>
              <p>
                Originally invited
                <span>{date.format(new Date(invite.createdAt))}</span>
              </p>
              <span className={s.pending}>Pending Invitation</span>
            </div>
            <div className={s.note}>
              <Info size={17} />
              {revoke
                ? "The invitation link will stop working. You can send a new invitation later if needed."
                : "This will email a new invitation to the same address and replace the previous link."}
            </div>
          </>
        ) : (
          <>
            <label>
              Full Name <b>*</b>
              <span>
                <User />
                <input
                  name="name"
                  placeholder="Enter full name"
                  autoComplete="off"
                  required
                  disabled={busy}
                  aria-invalid={!!errors.name}
                  aria-describedby="name-note"
                />
              </span>
              <small role="alert" id="name-note">
                {errors.name}
              </small>
            </label>
            <label>
              Email Address <b>*</b>
              <span>
                <Mail />
                <input
                  type="email"
                  name="email"
                  autoComplete="off"
                  placeholder="Enter email address"
                  required
                  disabled={busy}
                  aria-invalid={!!errors.email}
                  aria-describedby="email-note"
                />
              </span>
              <small id="email-note" role={errors.email ? "alert" : undefined}>
                {errors.email ||
                  "An invitation will be sent to this email address."}
              </small>
            </label>
            <div className={s.permissions}>
              <strong>What can a Manager do?</strong>
              {[
                "Help manage wedding events and tasks.",
                "Manage expenses, vendors and guests.",
                "Collaborate with other organizers.",
              ].map((line) => (
                <p key={line}>
                  <CircleCheck />
                  {line}
                </p>
              ))}
              <p>
                <Ban />
                Cannot invite or remove organizers.
              </p>
            </div>
          </>
        )}
        {errors.message && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3">
            {errors.message}
          </p>
        )}
        <div className={ui.buttons}>
          <button
            data-safe={invite ? true : undefined}
            type="button"
            onClick={close}
            disabled={busy}
          >
            {revoke ? "Keep Invitation" : "Cancel"}
          </button>
          <button
            type="submit"
            className={revoke ? ui.danger : ui.confirm}
            disabled={busy}
          >
            {busy ? (
              <LoaderCircle className="animate-spin" />
            ) : revoke ? (
              <UserMinus />
            ) : (
              <Send />
            )}
            {busy
              ? revoke
                ? "Revoking…"
                : invite
                  ? "Resending…"
                  : "Sending invitation…"
              : revoke
                ? "Revoke Invitation"
                : invite
                  ? "Resend Invitation"
                  : "Send Invitation"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
