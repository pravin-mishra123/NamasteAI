import { z } from "zod";
export const inviteInput = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, "Please enter the manager's full name.")
    .max(120, "Use at most 120 characters.")
    .regex(/^[^\r\n]+$/, "Enter a name on one line."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Use at most 254 characters.")
    .pipe(z.email("Please enter a valid email address.")),
  role: z.literal("MANAGER").default("MANAGER"),
});
export type InviteInput = z.output<typeof inviteInput>;
export type Member = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "MANAGER";
  isCreator: boolean;
  roleRevision: number;
  joinedAt: string | null;
};
export type Invite = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "MANAGER";
  status: "PENDING" | "EXPIRED" | "REVOKED" | "ACCEPTED";
  createdAt: string;
  expiresAt: string;
};
export function membershipTag(joinedAt: string | null, revision = 0) {
  const base = joinedAt ?? "legacy";
  return JSON.stringify(revision ? base + ":" + revision : base);
}
