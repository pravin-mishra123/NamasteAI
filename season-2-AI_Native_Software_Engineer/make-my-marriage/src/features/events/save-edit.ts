import { eventTag, type EventData } from "@/lib/contracts/events";
import type { WeddingData } from "@/lib/contracts/wedding";

export type EventContext = Pick<WeddingData, "id" | "timezone" | "revision">;

export async function saveEdit(
  event: Pick<EventData, "id" | "revision">,
  wedding: EventContext,
  body: string,
) {
  // Manager removal can advance the wedding revision without changing this
  // event. Always send the original event revision, even on the single retry.
  function patch(revision: number) {
    return fetch("/api/v1/events/" + event.id, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "If-Match": eventTag(event, revision),
      },
      body,
    });
  }
  const result = await patch(wedding.revision);
  if (result.status !== 412) return result;
  const latest = await fetch("/api/v1/wedding", { cache: "no-store" });
  if (!latest.ok) return latest.status === 404 ? result : latest;
  const current: EventContext | undefined = (await latest.json()).data;
  if (
    current?.id !== wedding.id ||
    current.timezone !== wedding.timezone ||
    !Number.isSafeInteger(current.revision) ||
    current.revision <= wedding.revision
  )
    return result;
  return patch(current.revision);
}
