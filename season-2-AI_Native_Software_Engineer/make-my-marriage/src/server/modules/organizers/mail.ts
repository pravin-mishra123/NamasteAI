import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  randomUUID,
} from "node:crypto";
import { Invitation, InviteMail } from "./models";
import { Wedding } from "../wedding/models";

function key() {
  const secret =
    process.env.TOKEN_ENCRYPTION_KEY ||
    (process.env.NODE_ENV !== "production" && process.env.SESSION_SECRET);
  if (!secret || secret.length < 32)
    throw new Error("Missing invitation encryption key");
  return createHash("sha256")
    .update("organizer-mail:" + secret)
    .digest();
}
export function compose(name: string, recipient: string, token: string) {
  const url = new URL("/join", process.env.APP_URL);
  url.hash = new URLSearchParams({ token }).toString();
  const payload = {
    to: [recipient],
    subject: "Your invitation to Make My Marriage",
    text:
      "Hello " +
      name +
      ",\n\nYou've been invited to help plan a wedding as a Manager. Open your private invitation using this email address within seven days.\n\n" +
      url.href +
      "\n\nIf you weren't expecting this invitation, you can ignore this email.",
  };
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}
function decode(payload: string) {
  const data = Buffer.from(payload, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
  cipher.setAuthTag(data.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString(
      "utf8",
    ),
  );
}
export async function drainInvitations(jobId?: string) {
  const apiKey = process.env.RESEND_API_KEY,
    from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey) throw new Error("Mail delivery is not configured");
  let processed = 0,
    failed = 0;
  const deadline = Date.now() + 20000;
  while (processed < 10 && Date.now() < deadline) {
    const now = new Date(),
      leaseOwner = randomUUID();
    const job = await InviteMail.findOneAndUpdate(
      {
        type: "ORGANIZER_INVITE",
        ...(!from ? { sender: { $exists: true } } : {}),
        ...(jobId ? { _id: jobId } : {}),
        $or: [
          { status: "PENDING", nextAttemptAt: { $lte: now } },
          { status: "PROCESSING", leaseUntil: { $lte: now } },
        ],
      },
      // Freeze both values atomically with the lease, including on lease recovery.
      [
        {
          $set: {
            status: "PROCESSING",
            leaseOwner,
            leaseUntil: new Date(Date.now() + 60000),
            firstAttemptAt: {
              $cond: [{ $eq: ["$attempts", 0] }, now, "$firstAttemptAt"],
            },
            sender: {
              $cond: [
                { $eq: ["$attempts", 0] },
                { $literal: from ?? null },
                "$sender",
              ],
            },
            attempts: { $add: ["$attempts", 1] },
          },
        },
      ],
      {
        updatePipeline: true,
        sort: { nextAttemptAt: 1 },
        returnDocument: "after",
      },
    ).lean();
    if (!job) break;
    processed++;
    const lease = {
      _id: job._id,
      weddingId: job.weddingId,
      status: "PROCESSING" as const,
      leaseOwner,
    };
    const finish = (
      status: "SENT" | "CANCELLED" | "PENDING" | "FAILED",
      extra = {},
    ) =>
      InviteMail.updateOne(lease, {
        $set: { status, ...extra },
        $unset: {
          leaseOwner: 1,
          leaseUntil: 1,
          ...(status === "PENDING" ? {} : { payloadEncrypted: 1 }),
        },
      });
    const valid = await Invitation.exists({
      _id: job.organizerInvitationId,
      weddingId: job.weddingId,
      status: "PENDING",
      "token.hash": job.tokenHash,
      "token.expiresAt": { $gt: now },
    });
    if (
      !valid ||
      !(await Wedding.exists({ _id: job.weddingId, status: "ACTIVE" }))
    ) {
      await finish("CANCELLED");
      continue;
    }
    // Never restart the window or guess the sender for an older, already attempted job.
    const cutoff = job.firstAttemptAt
      ? job.firstAttemptAt.getTime() + 23 * 3600000
      : 0;
    if (job.attempts > 4 || Date.now() >= cutoff || !job.sender) {
      await finish("FAILED");
      failed++;
      continue;
    }
    let retryAfter = 0;
    let permanent = false;
    try {
      const payload = decode(job.payloadEncrypted!);
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + apiKey,
          "Content-Type": "application/json",
          "Idempotency-Key": "organizer-" + job._id,
        },
        body: JSON.stringify({ from: job.sender, ...payload }),
        signal: AbortSignal.timeout(6000),
        redirect: "error",
      });
      if (!response.ok) {
        permanent =
          response.status < 500 && ![408, 409, 429].includes(response.status);
        const delay = response.headers.get("retry-after");
        if (delay)
          retryAfter = /^\d+$/.test(delay)
            ? Date.now() + Number(delay) * 1000
            : Date.parse(delay);
        throw new Error("Provider rejected request");
      }
      const { id } = await response.json();
      if (typeof id !== "string")
        throw new Error("Missing provider identifier");
      await finish("SENT", { providerMessageId: id, sentAt: new Date() });
    } catch {
      failed++;
      const nextAttempt = Math.max(
        retryAfter || 0,
        Date.now() + 60000 * 2 ** (job.attempts - 1) + Math.random() * 10000,
      );
      if (permanent || job.attempts >= 4 || nextAttempt >= cutoff)
        await finish("FAILED");
      else
        await finish("PENDING", {
          nextAttemptAt: new Date(nextAttempt),
        });
    }
  }
  return { processed, failed };
}
