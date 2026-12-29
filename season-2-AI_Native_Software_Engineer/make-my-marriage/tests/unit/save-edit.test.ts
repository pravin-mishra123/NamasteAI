import { afterEach, expect, test, vi } from "vitest";
import { saveEdit } from "@/features/events/save-edit";

const wedding = { id: "w", timezone: "Asia/Kolkata", revision: 3 };
const event = { id: "music", revision: 2 };
const draft = JSON.stringify({ dressCode: "Festive" });
const stale = () => new Response(null, { status: 412 });

afterEach(() => {
  vi.unstubAllGlobals();
});

test.each([200, 412])(
  "retry preserves the draft and original event tag on HTTP %i",
  async (status) => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(stale())
      .mockResolvedValueOnce(
        Response.json({ data: { ...wedding, revision: 4 } }),
      )
      .mockResolvedValueOnce(new Response(null, { status }));
    vi.stubGlobal("fetch", request);
    expect((await saveEdit(event, wedding, draft)).status).toBe(status);
    expect(request).toHaveBeenCalledTimes(3);
    expect(request.mock.calls[1]).toEqual([
      "/api/v1/wedding",
      { cache: "no-store" },
    ]);
    for (const [index, revision] of [
      [0, 3],
      [2, 4],
    ]) {
      const [url, init] = request.mock.calls[index];
      expect(url).toBe("/api/v1/events/music");
      expect(init).toMatchObject({
        method: "PATCH",
        body: draft,
        headers: { "If-Match": '"music-2-' + revision + '"' },
      });
    }
  },
);

test.each([
  wedding,
  { ...wedding, revision: 4, timezone: "Europe/Paris" },
  { ...wedding, revision: 4, id: "other" },
])("keeps the conflict for %o", async (data) => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(stale())
    .mockResolvedValueOnce(Response.json({ data }));
  vi.stubGlobal("fetch", request);
  expect((await saveEdit(event, wedding, draft)).status).toBe(412);
  expect(request).toHaveBeenCalledTimes(2);
});
