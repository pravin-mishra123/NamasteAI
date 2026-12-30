import { UserRound } from "lucide-react";
import type { Coordinator } from "@/lib/contracts/events";

export type CoordinatorOption = Coordinator & { email?: string };

export function coordinatorOptions(
  roster: (Coordinator & { email: string })[],
): CoordinatorOption[] {
  const names = roster.map(({ name }) =>
    name.normalize().trim().replace(/\s+/g, " ").toLowerCase(),
  );
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return roster.map(({ id, name, role, isCreator, email }, index) => ({
    id,
    name,
    role,
    isCreator,
    email: counts.get(names[index]) === 1 ? undefined : email,
  }));
}

export function roleName(person: Pick<Coordinator, "role" | "isCreator">) {
  return person.isCreator
    ? "Wedding Creator"
    : person.role === "ADMIN"
      ? "Co-Admin"
      : "Manager";
}

export function Identity({
  person,
  current,
}: {
  person: CoordinatorOption;
  current: string;
}) {
  const initials = person.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  return (
    <>
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold text-primary"
      >
        {initials}
      </span>
      <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-left">
        <span className="font-medium wrap-anywhere">
          {person.name}
          {current === person.id ? " (You)" : ""}
          {person.email && (
            <span className="block text-xs font-normal text-muted-foreground">
              {person.email}
            </span>
          )}
        </span>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-primary">
          {roleName(person)}
        </span>
      </span>
    </>
  );
}

export type Directory = { current: string; coordinators: Coordinator[] };

export function CoordinatorLabel({
  id,
  current,
  coordinators,
}: { id?: string } & Directory) {
  const person = coordinators.find((m) => m.id === id);
  return (
    <>
      <UserRound />
      Coordinator:{" "}
      {person
        ? person.name + (id === current ? " (You)" : "")
        : id
          ? "Unavailable"
          : "Unassigned"}
    </>
  );
}
