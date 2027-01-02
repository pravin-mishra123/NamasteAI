import { organizerAccess } from "@/server/http/organizer-access";
import { responses } from "@/server/http/json";
import { receiptUploadLimit } from "@/server/security/auth-limit";
import { readReceipt, stageReceipt } from "@/server/modules/expenses/receipts";
import {
  receiptTypes,
  receiptLimit,
  receiptChunkSize,
} from "@/lib/contracts/expenses";

function streamReceipt(bytes: Buffer) {
  let offset = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      const end = Math.min(bytes.length, offset + 64 * 1024);
      controller.enqueue(new Uint8Array(bytes.subarray(offset, end)));
      offset = end;
      if (offset === bytes.length) controller.close();
    },
  });
}
async function handle(request: Request) {
  const { ok, fail } = responses();
  try {
    const access = await organizerAccess(request, fail);
    if (access instanceof Response) return access;
    const { user, wedding } = access;
    if (request.method === "GET") {
      const id = new URL(request.url).searchParams.get("id") ?? "";
      const row = /^[a-f0-9]{24}$/i.test(id)
        ? await readReceipt(wedding.id, user.id, id)
        : null;
      if (!row) return fail(404, "NOT_FOUND", "Receipt no longer available.");
      const name = encodeURIComponent(row.name).replaceAll("'", "%27");
      return new Response(streamReceipt(row.bytes), {
        headers: {
          "Content-Type": row.mime,
          "Content-Disposition": "attachment; filename*=UTF-8''" + name,
          "X-Receipt-Name": name,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "default-src 'none'; sandbox",
        },
      });
    }
    const retry = await receiptUploadLimit(user.id);
    if (retry) {
      const response = fail(
        429,
        "RATE_LIMITED",
        "Too many uploads. Please wait a minute and try again.",
      );
      response.headers.set("Retry-After", String(retry));
      return response;
    }
    const mime = request.headers.get("Content-Type") ?? "";
    if (!request.body || !receiptTypes.includes(mime))
      return fail(
        415,
        "INVALID_IMAGE",
        "Please upload a PDF, JPG, PNG or WebP file.",
      );
    const tooLarge = () =>
      fail(413, "TOO_LARGE", "Use the receipt uploader for files up to 10 MB.");
    if (Number(request.headers.get("content-length")) > receiptChunkSize)
      return tooLarge();
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > receiptChunkSize) {
        await reader.cancel();
        return tooLarge();
      }
      chunks.push(value);
    }
    const total = Number(request.headers.get("X-Receipt-Size") ?? size);
    const offset = Number(request.headers.get("X-Receipt-Offset") ?? 0);
    const uploadId = request.headers.get("X-Receipt-Id");
    if (total > receiptLimit) return tooLarge();
    if (
      !Number.isSafeInteger(total) ||
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      !size ||
      offset + size > total ||
      size !== Math.min(receiptChunkSize, total - offset) ||
      (offset === 0
        ? uploadId !== null
        : !uploadId || !/^[a-f0-9]{24}$/i.test(uploadId))
    )
      return fail(400, "INVALID_CHUNK", "Invalid upload. Please retry.");
    const result = await stageReceipt(
      wedding.id,
      user,
      request.headers.get("X-Receipt-Name") ?? "",
      mime,
      Buffer.concat(chunks),
      total,
      offset,
      uploadId,
    );
    if (result === "denied")
      return fail(403, "FORBIDDEN", "Wedding access changed.");
    if (result === "quota")
      return fail(
        409,
        "STORAGE_QUOTA",
        "There isn’t enough wedding storage for this receipt. Free up space or choose a smaller file.",
      );
    return result
      ? ok({ id: result.id }, result.pending ? 202 : 201)
      : fail(
          422,
          mime === "application/pdf" ? "INVALID_PDF" : "INVALID_IMAGE",
          mime === "application/pdf"
            ? "Choose a valid, unlocked PDF without scripts or embedded files."
            : "This image could not be opened. Choose a still image up to 40 megapixels.",
        );
  } catch {
    return fail(
      503,
      "UNAVAILABLE",
      "Couldn’t access the receipt. Please try again.",
    );
  }
}
export { handle as GET, handle as POST };
