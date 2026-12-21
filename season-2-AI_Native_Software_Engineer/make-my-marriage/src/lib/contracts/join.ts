import { z } from "zod";
import type { PublicUser } from "./auth";

export const invitationToken = z.string().regex(/^[-\w]{43}$/);
export type Preview = {
  weddingName: string;
  role: "MANAGER";
  account?: PublicUser;
  sessionTag?: string;
  step?: "secure" | "confirm" | "conflict" | "mismatch" | "accepted";
};
