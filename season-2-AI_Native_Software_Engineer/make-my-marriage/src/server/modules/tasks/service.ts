import "server-only";
import mongoose, { type Types } from "mongoose";
import { createHash } from "node:crypto";
import { Temporal } from "@js-temporal/polyfill";
import type { TaskInput, TaskQuery } from "@/lib/contracts/tasks";
import type { PublicUser } from "@/lib/contracts/auth";
import type { WeddingData } from "@/lib/contracts/wedding";
import { Category, Wedding } from "../wedding/models";
import { defaults } from "../wedding/workspace";
import { User } from "../auth/models";
import { WeddingEvent } from "../events/model";
import { clock, eventFilter } from "../events/schedule";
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
export async function taskCategories(weddingId: string) {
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
  const rows = await Category.find({ weddingId, kind: "TASK", archived: false })
    .select("name")
    .sort({ name: 1 })
    .lean();
  return rows.map((c) => ({ id: String(c._id), name: c.name }));
}
export async function listTasks(
  wedding: WeddingData,
  { page, limit }: TaskQuery,
) {
  const weddingId = wedding.id;
  const [rows, total] = await Promise.all([
    Task.find({ weddingId })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Task.countDocuments({ weddingId }),
  ]);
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
    User.find({
      weddingId,
      status: "ACTIVE",
      role: { $in: ["ADMIN", "MANAGER"] },
      _id: { $in: rows.map((t) => t.assigneeId).filter(Boolean) },
    })
      .select("name")
      .lean(),
  ]);
  const now = clock(wedding.timezone).midnight.getTime();
  const data = rows.map((row) => {
    const t = dto(row, now);
    return {
      ...t,
      category: categories.find((c) => String(c._id) === t.categoryId)?.name,
      event: events.find((e) => String(e._id) === t.eventId)?.name,
      assignee: users.find((u) => String(u._id) === t.assigneeId)?.name,
    };
  });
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
    // Serialize with event changes and Manager removal before validating links.
    const root = await Wedding.findOneAndUpdate(
      { _id: weddingId, status: "ACTIVE" },
      { $inc: { taskSequence: 1 } },
      { session, timestamps: false },
    )
      .select("timezone")
      .lean();
    if (!root) return "denied" as const;
    const active = {
      weddingId,
      status: "ACTIVE",
      role: { $in: ["ADMIN", "MANAGER"] },
    } as const;
    if (!(await User.exists({ ...active, _id: user.id }).session(session)))
      return "denied" as const;
    const previous = await Task.findOne(lookup).session(session).lean();
    const today = clock(root.timezone).midnight.getTime();
    if (previous)
      return previous.requestHash === requestHash
        ? dto(previous, today)
        : ("conflict" as const);
    const { dueDate, dueAt, assigneeId, categoryId, eventId, ...values } =
      input;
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
          clock(root.timezone),
        ),
        _id: eventId,
      }).session(session))
    )
      return "eventId" as const;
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
