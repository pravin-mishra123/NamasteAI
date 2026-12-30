import { z } from "zod";
export const priorities = ["LOW", "MEDIUM", "HIGH"] as const;
export const priorityNames = { LOW: "Low", MEDIUM: "Medium", HIGH: "High" };
export const statusNames = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
};
const id = z
  .string()
  .regex(/^[a-f0-9]{24}$/i)
  .toLowerCase()
  .optional();
export const taskCreate = z
  .strictObject({
    title: z.string().trim().min(1, "Enter a task title.").max(160),
    description: z.string().trim().max(2000).optional(),
    categoryId: id,
    eventId: id,
    assigneeId: id,
    dueDate: z.iso
      .date()
      .refine((d) => !d.startsWith("0000"))
      .optional(),
    dueAt: z.iso.datetime().optional(),
    priority: z.enum(priorities).default("MEDIUM"),
    status: z.literal("TODO").optional(),
  })
  .refine((v) => !(v.dueAt && v.dueDate));
export type TaskInput = z.output<typeof taskCreate>;
export const taskPatch = z
  .strictObject({
    title: taskCreate.shape.title.optional(),
    description: taskCreate.shape.description.nullable(),
    categoryId: id.nullable(),
    eventId: id.nullable(),
    assigneeId: id.nullable(),
    dueDate: taskCreate.shape.dueDate.nullable(),
    dueAt: taskCreate.shape.dueAt.nullable(),
    priority: z.enum(priorities).optional(),
    status: z.enum(["TODO", "IN_PROGRESS", "COMPLETED"]).optional(),
  })
  .refine(
    (v) =>
      Object.keys(v).length > 0 &&
      (v.dueAt === undefined || v.dueDate === undefined),
  );
export type TaskPatch = z.output<typeof taskPatch>;
export function taskTag(id: string, revision: number) {
  return '"task-' + id + "-" + revision + '"';
}
export function taskPath(path: string, page: number) {
  return page > 1 ? path + "?page=" + page : path;
}
export const taskQuery = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
export type TaskQuery = z.output<typeof taskQuery>;
export type Option = { id: string; name: string };
export const unavailable = {
  categoryId:
    "This category is no longer available. Choose another category or leave the task uncategorized.",
  eventId:
    "This event is no longer available. Select another event or create the task without linking an event.",
  assigneeId:
    "This organizer is no longer available. Select another organizer or leave the task unassigned.",
};
