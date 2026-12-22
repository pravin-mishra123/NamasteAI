import "server-only";
import { after } from "next/server";
import { drainInvitations } from "./mail";
import { z } from "zod";
import { currentAccount, validOrigin } from "@/server/auth/session";
import { organizerLimit } from "@/server/security/auth-limit";
import { readJson, responses } from "@/server/http/json";
import { inviteInput } from "@/lib/contracts/organizers";
import { currentWedding } from "../wedding/workspace";
import { roster, historyPage, manage, type Command } from "./team";
import { removeManager } from "./remove";
import { changeRole } from "./roles";
const pagination = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export async function organizers(
  request: Request,
  action:
    "list" | "history" | "create" | "resend" | "revoke" | "remove" | "role",
  id?: string,
) {
  const { fail, ok, noContent, list } = responses();
  function throttled(seconds: number, message: string) {
    const response = fail(429, "RATE_LIMITED", message);
    response.headers.set("Retry-After", String(seconds));
    return response;
  }
  try {
    if (request.method !== "GET" && !validOrigin(request))
      return fail(403, "FORBIDDEN", "Invalid request origin.");
    const user = await currentAccount();
    if (!user) return fail(401, "INVALID_SESSION", "Sign in to continue.");
    const retry = await organizerLimit(user.id);
    if (retry)
      return throttled(
        retry,
        "Too many organizer requests. Please try again later.",
      );
    if (!user.weddingId || !(await currentWedding(user)))
      return fail(403, "FORBIDDEN", "An active wedding is required.");
    if (action === "list") return ok(await roster(user.weddingId));
    if (user.role !== "ADMIN")
      return fail(403, "FORBIDDEN", "Only Admins can manage organizers.");
    if (action === "remove" || action === "role") {
      const missing = () => fail(404, "NOT_FOUND", "Organizer not found.");
      if (!id || !/^[a-f0-9]{24}$/.test(id)) return missing();
      const tag = request.headers.get("if-match")?.trim();
      if (!tag)
        return fail(
          428,
          "PRECONDITION_REQUIRED",
          "Load the organizer list before making changes.",
        );
      if (action === "role") {
        if (
          !/^application\/json(?:;|$)/i.test(
            request.headers.get("content-type") ?? "",
          )
        )
          return fail(415, "UNSUPPORTED_MEDIA_TYPE", "Send JSON.");
        const body = await readJson(request);
        if (body.status !== 200)
          return fail(body.status, "INVALID_BODY", "Invalid request.");
        const parsed = z
          .strictObject({ role: z.enum(["ADMIN", "MANAGER"]) })
          .safeParse(body.value);
        if (!parsed.success)
          return fail(400, "VALIDATION_ERROR", "Choose Admin or Manager.");
        const result = await changeRole(user, id, parsed.data.role, tag);
        if (result === "denied")
          return fail(
            403,
            "FORBIDDEN",
            "Only the Wedding Creator can change another organizer’s role.",
          );
        if (result === "limit")
          return fail(409, "CO_ADMIN_LIMIT", "A Co-Admin is already assigned.");
        if (result === "stale")
          return fail(412, "MEMBERSHIP_CHANGED", "Refresh the organizer list.");
        return result === "updated" ? noContent() : missing();
      }
      const result = await removeManager(user, id, tag);
      if (result === "denied")
        return fail(403, "FORBIDDEN", "Admin access required.");
      if (result === "stale")
        return fail(412, "MEMBERSHIP_CHANGED", "Refresh the organizer list.");
      return result === "removed" ? noContent() : missing();
    }
    if (action === "history") {
      const query = pagination.safeParse(
        Object.fromEntries(new URL(request.url).searchParams),
      );
      if (!query.success)
        return fail(400, "INVALID_QUERY", "Check the requested page.");
      const result = await historyPage(
        user.weddingId,
        query.data.page,
        query.data.limit,
      );
      return list(result.data, result.pagination);
    }
    const missing = () => fail(404, "NOT_FOUND", "Invitation not found.");
    let cmd: Command;
    if (action === "create") {
      if (
        !/^application\/json(?:;|$)/i.test(
          request.headers.get("content-type") ?? "",
        )
      )
        return fail(415, "UNSUPPORTED_MEDIA_TYPE", "Send JSON.");
      const body = await readJson(request);
      if (body.status !== 200)
        return fail(body.status, "INVALID_BODY", "Invalid request.");
      const parsed = inviteInput.safeParse(body.value);
      if (!parsed.success)
        return fail(
          400,
          "VALIDATION_ERROR",
          "Check the name and email address.",
        );
      cmd = { kind: "create", input: parsed.data };
    } else {
      if (!id || !/^[a-f0-9]{24}$/.test(id)) return missing();
      if (action === "revoke") cmd = { kind: "revoke", id };
      else {
        const key = request.headers.get("Idempotency-Key");
        if (!key || !/^[-\w]{1,128}$/.test(key))
          return fail(400, "INVALID_KEY", "Supply an idempotency key.");
        cmd = { kind: "resend", id, key };
      }
    }
    const result = await manage(user, cmd);
    if (result.kind === "created" || result.kind === "queued") {
      const jobId =
        result.kind === "created" ? result.jobId : result.data.operationId;
      // Attempt just this invitation. The scheduled worker recovers pending jobs.
      after(async () => {
        try {
          await drainInvitations(jobId);
        } catch {
          console.error(
            "Organizer email worker unavailable. Check mail and database configuration.",
          );
        }
      });
    }
    switch (result.kind) {
      case "missing":
        return missing();
      case "denied":
        return fail(403, "FORBIDDEN", "Admin access required.");
      case "limited":
        return throttled(3600, "Too many invitations. Please try again later.");
      case "changed":
        return fail(
          409,
          "INVITATION_CHANGED",
          "This invitation is no longer pending.",
        );
      case "member":
        return fail(
          409,
          "ALREADY_MEMBER",
          "This person is already an organizer for your wedding.",
        );
      case "duplicate":
        return fail(
          409,
          "INVITE_PENDING",
          "An invitation is already pending for this email address.",
        );
      case "revoked":
        return noContent();
      case "created":
        return ok(result.data, 201);
      case "queued":
        return ok(result.data, 202);
    }
  } catch {
    return fail(
      503,
      "UNAVAILABLE",
      "The organizer service is temporarily unavailable. Please try again.",
    );
  }
}
