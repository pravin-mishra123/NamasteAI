import "server-only";
import { Types, type PipelineStage } from "mongoose";
import { Temporal } from "@js-temporal/polyfill";
import type { TaskQuery } from "@/lib/contracts/tasks";
import type { WeddingData } from "@/lib/contracts/wedding";
import { Task, type TaskRecord } from "./model";
import { clock } from "../events/schedule";
import { WeddingEvent } from "../events/model";
import { roster } from "../organizers/team";

export async function filterChoices(weddingId: string) {
  const [members, events] = await Promise.all([
    roster(weddingId),
    WeddingEvent.find({ weddingId })
      .select("name")
      .sort({ startsAt: 1 })
      .lean(),
  ]);
  return {
    members: members.map((m) => ({
      id: m.id,
      name: m.name,
      email: m.email,
      role: m.role,
      isCreator: m.isCreator,
    })),
    events: events.map((e) => ({ id: String(e._id), name: e.name })),
  };
}
const link = (id: string) => (id === "none" ? null : new Types.ObjectId(id));
export async function searchTasks(
  wedding: WeddingData,
  userId: string,
  q: TaskQuery,
  allMatches = false,
) {
  const { page, limit, sort = "newest" } = q;
  const match: Record<string, unknown> = {
    weddingId: new Types.ObjectId(wedding.id),
    deletedAt: null,
  };
  if (q.q) {
    const text = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    match.$or = [{ title: text }, { description: text }];
  }
  if (q.status) match.status = { $in: q.status.split(",") };
  if (q.priority) match.priority = { $in: q.priority.split(",") };
  if (q.categoryId)
    match.categoryId = { $in: q.categoryId.split(",").map(link) };
  if (q.eventId) match.eventId = link(q.eventId);
  if (q.view === "mine" || q.assigneeId === "me")
    match.assigneeId = new Types.ObjectId(userId);
  else if (q.assigneeId) match.assigneeId = link(q.assigneeId);
  const { midnight } = clock(wedding.timezone);
  if (q.due) {
    const tomorrow = new Date(
      Temporal.Instant.fromEpochMilliseconds(midnight.getTime())
        .toZonedDateTimeISO(wedding.timezone)
        .add({ days: 1 })
        .startOfDay().epochMilliseconds,
    );
    if (q.due === "overdue") {
      match.dueAt = { $type: "date", $lt: midnight };
      match.$and = [{ status: { $ne: "COMPLETED" } }];
    } else
      match.dueAt =
        q.due === "none"
          ? null
          : q.due === "today"
            ? { $gte: midnight, $lt: tomorrow }
            : { $gte: tomorrow };
  }
  const order: Record<string, 1 | -1> = {};
  const computed: Record<string, unknown> = {};
  if (sort === "earliest" || sort === "latest") {
    computed.undated = { $cond: [{ $ifNull: ["$dueAt", false] }, 0, 1] };
    order.undated = 1;
    order.dueAt = sort === "earliest" ? 1 : -1;
  } else if (sort === "high" || sort === "low") {
    computed.rank = { $indexOfArray: [["LOW", "MEDIUM", "HIGH"], "$priority"] };
    order.rank = sort === "high" ? -1 : 1;
  } else if (sort === "az" || sort === "za")
    order.title = sort === "az" ? 1 : -1;
  order.createdAt = sort === "oldest" ? 1 : -1;
  order._id = order.createdAt;
  type Row = TaskRecord & { _id: Types.ObjectId };
  const stages: PipelineStage[] = [{ $match: match }];
  if (Object.keys(computed).length) stages.push({ $addFields: computed });
  stages.push({ $sort: order });
  const options = order.title
    ? { collation: { locale: "en", strength: 2 } }
    : {};
  if (allMatches) {
    const rows = await Task.aggregate<Row>(stages).option(options);
    return { rows, total: rows.length };
  }
  const [result] = await Task.aggregate<{
    data: Row[];
    count: { total: number }[];
  }>(stages)
    .option(options)
    .facet({
      data: [{ $skip: (page - 1) * limit }, { $limit: limit }],
      count: [{ $count: "total" }],
    });
  return { rows: result.data, total: result.count[0]?.total ?? 0 };
}
