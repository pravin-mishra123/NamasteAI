import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Info,
  LogOut,
  ShieldCheck,
  UserPlus,
  UserMinus,
  LoaderCircle,
} from "lucide-react";
import { membershipTag, type Member } from "@/lib/contracts/organizers";
import { Modal } from "../events/modal";
import ui from "../events/manage.module.css";
import s from "./team.module.css";

export function RemoveDialog({
  member,
  close,
  done,
}: {
  member: Member;
  close: () => void;
  done: (removed: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [error, setError] = useState("");
  const [changed, setChanged] = useState("");
  const sending = useRef(false);
  async function remove() {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/organizers/" + member.id, {
        method: "DELETE",
        headers: {
          "If-Match": membershipTag(member.joinedAt, member.roleRevision),
        },
      });
      if (response.status === 204) return done(true);
      if (response.status === 401)
        return window.location.replace("/access-check");
      if (response.status === 404)
        return setChanged(
          member.name + " is no longer a Manager for this wedding.",
        );
      if (response.status === 412)
        return setChanged(
          "This membership has changed. Review the current organizer list before removing anyone.",
        );
      if (response.status === 403) {
        router.refresh();
        return setChanged(
          "Only Admins can remove Managers. Refresh the list to check your access.",
        );
      }
      if (response.status === 429)
        return setError(
          "Too many requests. Please wait a minute before trying again.",
        );
      throw new Error();
    } catch {
      setError(
        "We couldn’t remove this Manager. Please check your connection and try again.",
      );
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  if (changed)
    return (
      <Modal
        className={s.dialog}
        title="Organizer list updated"
        description={changed}
        icon={<Info />}
        close={() => done(false)}
      >
        <button
          className={s.primary + " mt-6 w-full"}
          onClick={() => done(false)}
        >
          Refresh organizers
        </button>
      </Modal>
    );
  return (
    <Modal
      className={s.dialog}
      title="Remove Manager?"
      icon={<UserMinus className="text-destructive" />}
      busy={busy}
      close={close}
      description={
        "Are you sure you want to remove " +
        member.name +
        " from your wedding planning team?"
      }
    >
      <div
        className={
          s.identity + " mt-5 flex-wrap rounded-xl border bg-[#fbf9f6] p-4"
        }
      >
        <span className={s.avatar}>
          {member.name
            .split(/\s+/)
            .slice(0, 2)
            .map((word) => Array.from(word)[0])
            .join("")
            .toUpperCase()}
        </span>
        <div className="min-w-0 flex-[1_1_135px]">
          <strong>{member.name}</strong>
          <p className="text-muted-foreground">{member.email}</p>
        </div>
        <span className={s.manager}>Manager</span>
      </div>
      {error ? (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4">
          {error}
        </p>
      ) : (
        <div className={s.permissions + " [&_svg]:size-4 [&_svg]:shrink-0"}>
          <p>
            <Info />
            They will immediately lose access to this wedding.
          </p>
          <p>
            <LogOut />
            They will be signed out of their active sessions.
          </p>
          <p>
            <ShieldCheck />
            This Manager will be unassigned from all events they coordinate. The
            events themselves will be preserved.
          </p>
          <p>
            <UserPlus />
            You can invite them again later if needed.
          </p>
        </div>
      )}
      <div className={ui.buttons}>
        <button data-safe disabled={busy} onClick={close}>
          Cancel
        </button>
        <button
          disabled={busy}
          className={ui.danger + " flex items-center justify-center gap-2"}
          onClick={remove}
        >
          {busy ? (
            <LoaderCircle className="motion-safe:animate-spin" size={17} />
          ) : (
            <UserMinus size={17} />
          )}
          {busy ? "Removing…" : error ? "Try Again" : "Remove Manager"}
        </button>
      </div>
    </Modal>
  );
}
