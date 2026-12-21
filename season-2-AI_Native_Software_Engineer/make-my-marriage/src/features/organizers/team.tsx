"use client";
import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import {
  Info,
  Users,
  Mail,
  Plus,
  Crown,
  EllipsisVertical,
  Send,
  UserMinus,
  CircleCheck,
  X,
} from "lucide-react";
import type { Member, Invite } from "@/lib/contracts/organizers";
import { InviteDialog, type Task } from "./invite-dialog";
import { RemoveDialog } from "./remove-dialog";
import ui from "../events/manage.module.css";
import s from "./team.module.css";

const count = (n: number, label: string) =>
  n + " " + label + (n === 1 ? "" : "s");
export function Team({
  members,
  invitations,
  current,
  timezone,
}: {
  members: Member[];
  invitations: Invite[] | null;
  current: string;
  timezone: string;
}) {
  const router = useRouter();
  const [task, setTask] = useState<Task | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [toast, setToast] = useState<ReactNode>("");
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 4800);
    return () => clearTimeout(id);
  }, [toast]);
  const admins = members.filter((m) => m.role === "ADMIN").length;
  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const invite = (
    <button
      className={s.primary}
      onClick={() => {
        setToast("");
        setTask({ kind: "create" });
      }}
    >
      <Plus size={17} />
      Invite Manager
    </button>
  );
  const empty = invitations !== null && admins === members.length;
  return (
    <main className={s.main}>
      <div className={s.top}>
        <div>
          <h1>Organizers</h1>
          <p>
            {invitations
              ? "Invite family members and manage the people helping you plan your wedding."
              : "See who’s helping plan your wedding."}
          </p>
        </div>
        {invitations && invite}
      </div>
      <aside className={s.banner}>
        <Info size={19} />
        <div>
          <strong>
            {invitations
              ? "Understanding organizer roles"
              : "Only Admins can invite and manage organizers."}
          </strong>
          {invitations && (
            <p>
              Admins can invite and manage organizers. Managers can help plan
              the wedding, manage events, tasks, expenses, vendors and guests,
              but cannot manage organizers.
            </p>
          )}
        </div>
      </aside>
      <div className={s.stats}>
        <section>
          <Users />
          <span>Active Organizers</span>
          <h2>{count(members.length, "Organizer")}</h2>
          <p>
            {count(admins, "Admin")} ·{" "}
            {count(members.length - admins, "Manager")}
          </p>
        </section>
        {invitations && (
          <section>
            <Mail />
            <span>Pending Invitations</span>
            <h2>{count(invitations.length, "Invitation")}</h2>
            <p>
              {invitations.length
                ? "Awaiting response"
                : "No pending invitations"}
            </p>
          </section>
        )}
      </div>
      <section className={s.directory}>
        <table>
          <thead>
            <tr>
              <th>Organizer</th>
              <th>Role</th>
              <th>Status</th>
              <th>{invitations ? "Joined / Invited Date" : "Joined Date"}</th>
              {invitations && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {[...members, ...(invitations ?? [])].map((row) => {
              const pending = "expiresAt" in row;
              const when = pending ? row.createdAt : row.joinedAt;
              return (
                <tr key={row.id}>
                  <td>
                    <div className={s.identity}>
                      <span className={s.avatar}>{initials(row.name)}</span>
                      <div>
                        <strong>{row.name}</strong>
                        {!pending && row.isCreator && (
                          <small>
                            <Crown size={13} />
                            Workspace Creator
                          </small>
                        )}
                        {row.id === current && <small>You</small>}
                        <p>{row.email}</p>
                      </div>
                    </div>
                  </td>
                  <td data-label="Role">
                    <span
                      className={row.role === "ADMIN" ? s.admin : s.manager}
                    >
                      {row.role === "ADMIN" ? "Admin" : "Manager"}
                    </span>
                  </td>
                  <td data-label="Status">
                    <span className={pending ? s.pending : s.active}>
                      {pending ? "Pending Invitation" : "Active"}
                    </span>
                  </td>
                  <td data-label={pending ? "Invited" : "Joined"}>
                    {pending && (
                      <span className="hidden lg:inline">Invited </span>
                    )}
                    {when ? date.format(new Date(when)) : "—"}
                  </td>
                  {invitations && (
                    <td className={s.actions}>
                      {pending ||
                      (row.role === "MANAGER" &&
                        !row.isCreator &&
                        row.id !== current) ? (
                        <DropdownMenu.Root>
                          <DropdownMenu.Trigger
                            aria-label={"Actions for " + row.name}
                            className={ui.trigger}
                          >
                            <EllipsisVertical size={19} />
                          </DropdownMenu.Trigger>
                          <DropdownMenu.Portal>
                            <DropdownMenu.Content
                              className={ui.menu}
                              align="end"
                              collisionPadding={12}
                              sideOffset={4}
                            >
                              {pending ? (
                                <>
                                  <DropdownMenu.Item
                                    onSelect={() =>
                                      setTask({ kind: "resend", invite: row })
                                    }
                                  >
                                    <Send />
                                    Resend invitation
                                  </DropdownMenu.Item>
                                  <DropdownMenu.Item
                                    className="border-t text-destructive"
                                    onSelect={() =>
                                      setTask({ kind: "revoke", invite: row })
                                    }
                                  >
                                    <UserMinus />
                                    Revoke invitation
                                  </DropdownMenu.Item>
                                </>
                              ) : (
                                <DropdownMenu.Item
                                  className="text-destructive"
                                  onSelect={() => {
                                    setToast("");
                                    setRemoving(row);
                                  }}
                                >
                                  <UserMinus />
                                  Remove Manager
                                </DropdownMenu.Item>
                              )}
                            </DropdownMenu.Content>
                          </DropdownMenu.Portal>
                        </DropdownMenu.Root>
                      ) : (
                        <span className="hidden lg:inline">—</span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {empty && (
          <div className={s.empty}>
            <Image
              src="/organizer-team.jpg"
              alt=""
              width={176}
              height={132}
              unoptimized
            />
            <h2>Plan together</h2>
            <p>
              Invite family members or trusted friends to help manage your
              wedding.
            </p>
            {invite}
          </div>
        )}
      </section>
      {removing && (
        <RemoveDialog
          member={removing}
          close={() => setRemoving(null)}
          done={(removed) => {
            if (removed)
              setToast(
                <>
                  <strong className="block">
                    Manager removed successfully
                  </strong>
                  {removing.name} no longer has access to this wedding.
                </>,
              );
            setRemoving(null);
            router.refresh();
          }}
        />
      )}
      {task && (
        <InviteDialog
          task={task}
          date={date}
          close={() => setTask(null)}
          done={(message) => {
            setTask(null);
            setToast(message);
            router.refresh();
          }}
        />
      )}
      {toast && (
        <div role="status" className={s.toast}>
          <CircleCheck />
          <div>{toast}</div>
          <button aria-label="Dismiss" onClick={() => setToast("")}>
            <X size={17} />
          </button>
        </div>
      )}
    </main>
  );
}
function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((v) => Array.from(v)[0])
    .join("")
    .toUpperCase();
}
