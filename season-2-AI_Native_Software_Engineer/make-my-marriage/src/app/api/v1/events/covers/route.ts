import { currentAccount, validOrigin } from "@/server/auth/session";
import { organizerLimit } from "@/server/security/auth-limit";
import { currentWedding } from "@/server/modules/wedding/workspace";
import { responses } from "@/server/http/json";
import { coverLimit, coverTypes } from "@/lib/contracts/events";
import { readCover, stageCover } from "@/server/modules/events/covers";

async function handle(request: Request) {
  const { fail, ok } = responses();
  try {
    if (request.method === "POST" && !validOrigin(request))
      return fail(403, "FORBIDDEN", "Invalid origin.");
    const user = await currentAccount();
    if (!user) return fail(401, "INVALID_SESSION", "Sign in to continue.");
    if (request.method === "POST") {
      const retry = await organizerLimit(user.id);
      if (retry) {
        const response = fail(
          429,
          "RATE_LIMITED",
          "Too many organizer requests. Please try again later.",
        );
        response.headers.set("Retry-After", String(retry));
        return response;
      }
    }
    const wedding = await currentWedding(user);
    if (!wedding) return fail(403, "FORBIDDEN", "Wedding required.");
    if (request.method === "GET") {
      const id = new URL(request.url).searchParams.get("id") ?? "";
      const image = /^[a-f0-9]{24}$/i.test(id)
        ? await readCover(wedding.id, id)
        : null;
      return image
        ? new Response(image, {
            headers: {
              "Content-Type": "image/webp",
              "Cache-Control": "private, no-store",
              "X-Content-Type-Options": "nosniff",
            },
          })
        : fail(404, "NOT_FOUND", "Cover not found.");
    }
    const mime = request.headers.get("content-type") ?? "";
    if (!coverTypes.includes(mime) || !request.body)
      return fail(415, "INVALID_IMAGE", "Choose JPEG, PNG or WebP.");
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > coverLimit) {
        await reader.cancel();
        return fail(413, "TOO_LARGE", "Choose an image up to 10 MB.");
      }
      chunks.push(value);
    }
    const id = await stageCover(wedding.id, mime, Buffer.concat(chunks));
    return id
      ? ok({ id }, 201)
      : fail(
          422,
          "INVALID_IMAGE",
          "Choose a valid still image up to 40 megapixels.",
        );
  } catch {
    return fail(
      503,
      "UNAVAILABLE",
      "Couldn’t load or save the cover. Try again.",
    );
  }
}
export { handle as GET, handle as POST };
