import "server-only";
import mongoose, { type Types } from "mongoose";
import { createHash } from "node:crypto";
import { Temporal } from "@js-temporal/polyfill";
import {
  taskTag,
  type TaskPatch,
  type TaskInput,
  type TaskQuery,
} from "@/lib/contracts/tasks";
import type { PublicUser } from "@/lib/contracts/auth";
import type { WeddingData } from "@/lib/contracts/wedding";
import { Category, Wedding } from "../wedding/models";
import { defaults } from "../wedding/workspace";
import { User } from "../auth/models";
import { coordinatorDirectory } from "../organizers/team";
import { WeddingEvent } from "../events/model";
import { clock, eventFilter } from "../events/schedule";
import { searchTasks } from "./search";
import { Task, type TaskRecord } from "./model";

export function deadline(day: string, zone: string) {
  const date = Temporal.PlainDate.from(day);
  const end = date.add({ days: 1 }).toZonedDateTime(zone).startOfDay();
  return new Date(end.epochMilliseconds - 1);
}
export function isOverdue(
  status: string,
  dueAt: Date | undefined | null,
  now: number,
) {
  return status !== "COMPLETED" && !!dueAt && dueAt.getTime() < now;
}
function dto(t: TaskRecord & { _id: Types.ObjectId }, now: number) {
  return {
    id: String(t._id),
    revision: t.revision ?? 0,
    createdBy: t.createdBy?.displayName,
    completedAt: t.completedAt?.toISOString(),
    title: t.title,
    description: t.description ?? undefined,
    priority: t.priority,
    status: t.status,
    categoryId: t.categoryId?.toString(),
    assigneeId: t.assigneeId?.toString(),
    eventId: t.eventId?.toString(),
    dueAt: t.dueAt?.toISOString(),
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    overdue: isOverdue(t.status, t.dueAt, now),
  };
}
export async function taskCategories(
  weddingId: string,
  selectedFilter?: TaskQuery["categoryId"],
) {
  // Backfill defaults for weddings created before Tasks. Never revive archived rows.
  const existing = await Category.distinct("normalizedName", {
    weddingId,
    kind: "TASK",
  });
  const missing = defaults.TASK.filter(
    (name) => !existing.includes(name.toLowerCase()),
  );
  if (missing.length)
    await Category.bulkWrite(
      missing.map((name) => ({
        updateOne: {
          filter: {
            weddingId,
            kind: "TASK",
            normalizedName: name.toLowerCase(),
          },
          update: { $setOnInsert: { name, isDefault: true, archived: false } },
          upsert: true,
        },
      })),
    );
  // Only checklist filters can opt into archived records. "none" is not an ObjectId.
  const selected =
    selectedFilter?.split(",").filter((id) => id !== "none") ?? [];
  const rows = await Category.find({
    weddingId,
    kind: "TASK",
    ...(selected.length
      ? { $or: [{ archived: false }, { _id: { $in: selected } }] }
      : { archived: false }),
  })
    .select("name isDefault archived")
    .sort({ name: 1 })
    .lean();
  return rows.map((c) => ({
    id: String(c._id),
    name: c.name,
    isDefault: c.isDefault,
    archived: c.archived,
  }));
}
export async function listTasks(
  wedding: WeddingData,
  query: TaskQuery,
  userId: string,
  allMatches = false,
) {
  const { page, limit } = query;
  const { rows, total } = await searchTasks(wedding, userId, query, allMatches);
  const data = await enrich(rows, wedding);
  return {
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
export async function createTask(
  user: PublicUser,
  wedding: WeddingData,
  input: TaskInput,
  key: string,
) {
  const weddingId = wedding.id;
  if (user.weddingId !== weddingId || !user.role) return "denied";
  const requestHash = createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex");
  const lookup = {
    weddingId,
    "createdBy.userId": user.id,
    idempotencyKey: key,
  };
  await Task.init();
  return mongoose.connection.transaction(async (session) => {
    const root = await lockWedding(user, weddingId, session);
    if (!root) return "denied" as const;
    const previous = await Task.findOne(lookup).session(session).lean();
    const today = clock(root.timezone).midnight.getTime();
    if (previous)
      return !previous.deletedAt && previous.requestHash === requestHash
        ? dto(previous, today)
        : ("conflict" as const);
    const { dueDate, dueAt, assigneeId, categoryId, eventId, ...values } =
      input;
    const invalid = await checkLinks(weddingId, root.timezone, input, session);
    if (invalid) return invalid;
    const record = await new Task({
      ...values,
      weddingId,
      assigneeId,
      categoryId,
      eventId,
      dueAt: dueDate ? deadline(dueDate, root.timezone) : dueAt,
      createdBy: { userId: user.id, displayName: user.name },
      idempotencyKey: key,
      requestHash,
    }).save({ session });
    return dto(record.toObject(), today);
  });
}
async function enrich(
  rows: (TaskRecord & { _id: Types.ObjectId })[],
  wedding: WeddingData,
) {
  const weddingId = wedding.id;
  const [categories, events, users] = await Promise.all([
    Category.find({
      weddingId,
      kind: "TASK",
      _id: { $in: rows.map((t) => t.categoryId).filter(Boolean) },
    })
      .select("name")
      .lean(),
    WeddingEvent.find({
      weddingId,
      _id: { $in: rows.map((t) => t.eventId).filter(Boolean) },
    })
      .select("name")
      .lean(),
    rows.some((row) => row.assigneeId) ? coordinatorDirectory(weddingId) : [],
  ]);
  const now = clock(wedding.timezone).midnight.getTime();
  return rows.map((row) => {
    const t = dto(row, now);
    const assignee = users.find((user) => user.id === t.assigneeId);
    return {
      ...t,
      category: categories.find((c) => String(c._id) === t.categoryId)?.name,
      event: events.find((e) => String(e._id) === t.eventId)?.name,
      assigneeRole: assignee?.role,
      assigneeIsCreator: assignee?.isCreator,
      assignee: assignee?.name,
    };
  });
}
export async function readTask(wedding: WeddingData, id: string) {
  if (!/^[0-9a-f]{24}$/.test(id)) return null;
  const row = await Task.findOne({
    _id: id,
    weddingId: wedding.id,
    deletedAt: null,
  }).lean();
  return row ? (await enrich([row], wedding))[0] : null;
}
export type TaskData = NonNullable<Awaited<ReturnType<typeof readTask>>>;

export async function taskSummary(wedding: WeddingData) {
  const { midnight } = clock(wedding.timezone);
  const today = Temporal.Instant.fromEpochMilliseconds(
    midnight.getTime(),
  ).toZonedDateTimeISO(wedding.timezone);
  const end = new Date(today.add({ days: 8 }).startOfDay().epochMilliseconds);
  const [summary] = await Task.aggregate<{
    counts: { _id: TaskData["status"]; count: number; overdue: number }[];
    upcoming: (TaskRecord & { _id: Types.ObjectId })[];
  }>([
    {
      $match: {
        weddingId: new mongoose.Types.ObjectId(wedding.id),
        deletedAt: null,
      },
    },
    {
      $facet: {
        counts: [
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 },
              overdue: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: [{ $type: "$dueAt" }, "date"] },
                        { $lt: ["$dueAt", midnight] },
                        { $ne: ["$status", "COMPLETED"] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
            },
          },
        ],
        upcoming: [
          {
            $match: {
              status: { $ne: "COMPLETED" },
              dueAt: { $gte: midnight, $lt: end },
            },
          },
          { $sort: { dueAt: 1, _id: 1 } },
          { $limit: 5 },
        ],
      },
    },
  ]);
  const totals = { TODO: 0, IN_PROGRESS: 0, COMPLETED: 0 };
  let overdue = 0,
    total = 0;
  for (const row of summary.counts) {
    totals[row._id] = row.count;
    total += row.count;
    overdue += row.overdue;
  }
  const upcoming = summary.upcoming.length
    ? await enrich(summary.upcoming, wedding)
    : [];
  return {
    total,
    totals,
    overdue,
    percent: !total
      ? 0
      : totals.COMPLETED === total
        ? 100
        : Math.min(99, Math.round((totals.COMPLETED * 100) / total)),
    upcoming: upcoming.map(
      ({ id, title, assignee, dueAt, priority, status }) => {
        const days = today
          .toPlainDate()
          .until(
            Temporal.Instant.from(dueAt!)
              .toZonedDateTimeISO(wedding.timezone)
              .toPlainDate(),
          ).days;
        return {
          id,
          title,
          assignee,
          priority,
          status,
          when:
            days === 0
              ? "Today"
              : days === 1
                ? "Tomorrow"
                : "In " + days + " days",
        };
      },
    ),
  };
}
export async function lockWedding(
  user: PublicUser,
  weddingId: string,
  session: mongoose.ClientSession,
) {
  // Serialize with event changes and Manager removal before validating links.
  const root = await Wedding.findOneAndUpdate(
    { _id: weddingId, status: "ACTIVE" },
    { $inc: { taskSequence: 1 } },
    { session, timestamps: false },
  )
    .select("timezone")
    .lean();
  if (!root) return null;
  const active = {
    weddingId,
    status: "ACTIVE",
    role: { $in: ["ADMIN", "MANAGER"] },
  } as const;
  if (!(await User.exists({ ...active, _id: user.id }).session(session)))
    return null;
  return root;
}
async function checkLinks(
  weddingId: string,
  timezone: string,
  { assigneeId, categoryId, eventId }: TaskPatch,
  session: mongoose.ClientSession,
) {
  const active = {
    weddingId,
    status: "ACTIVE",
    role: { $in: ["ADMIN", "MANAGER"] },
  } as const;
  if (
    assigneeId &&
    !(await User.exists({ ...active, _id: assigneeId }).session(session))
  )
    return "assigneeId" as const;
  if (
    categoryId &&
    !(await Category.exists({
      weddingId,
      _id: categoryId,
      kind: "TASK",
      archived: false,
    }).session(session))
  )
    return "categoryId" as const;
  if (
    eventId &&
    !(await WeddingEvent.exists({
      ...eventFilter(
        weddingId,
        { status: "UPCOMING", page: 1, limit: 1 },
        clock(timezone),
      ),
      _id: eventId,
    }).session(session))
  )
    return "eventId" as const;
}
export async function changeTask(
  user: PublicUser,
  wedding: WeddingData,
  id: string,
  tag: string,
  patch: TaskPatch | null,
) {
  const weddingId = wedding.id;
  if (user.weddingId !== weddingId || !user.role) return "denied";
  return mongoose.connection.transaction(async (session) => {
    const root = await lockWedding(user, weddingId, session);
    if (!root) return "denied" as const;
    const scope = { _id: id, weddingId, deletedAt: null };
    const task = await Task.findOne(scope).session(session).lean();
    if (!task) return "missing" as const;
    const revision = task.revision ?? 0;
    if (tag !== taskTag(id, revision)) return "stale" as const;
    const set: Record<string, unknown> = {};
    const unset: Record<string, 1> = {};
    if (!patch) {
      set.deletedAt = new Date();
      unset.assigneeId = unset.eventId = unset.categoryId = 1;
    } else {
      if (
        task.status === "COMPLETED" &&
        (patch.status !== "IN_PROGRESS" || Object.keys(patch).length !== 1)
      )
        return "locked" as const;
      const invalid = await checkLinks(
        weddingId,
        root.timezone,
        patch,
        session,
      );
      if (invalid) return invalid;
      const { dueDate, ...fields } = patch;
      for (const [field, value] of Object.entries(fields)) {
        if (value === null) unset[field] = 1;
        else set[field] = value;
      }
      if (dueDate === null) unset.dueAt = 1;
      else if (dueDate) set.dueAt = deadline(dueDate, root.timezone);
      if (patch.status === "COMPLETED") set.completedAt = new Date();
      else if (patch.status) unset.completedAt = 1;
    }
    const updated = await Task.findOneAndUpdate(
      {
        ...scope,
        revision: task.revision === undefined ? { $exists: false } : revision,
      },
      { $set: set, $unset: unset, $inc: { revision: 1 } },
      { session, returnDocument: "after", runValidators: true },
    ).lean();
    if (!updated) return "stale" as const;
    return dto(updated, clock(root.timezone).midnight.getTime());
  });
}
