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
export const sortNames = {
  newest: "Newest First",
  oldest: "Oldest First",
  earliest: "Due Date — Earliest First",
  latest: "Due Date — Latest First",
  high: "Priority — High to Low",
  low: "Priority — Low to High",
  az: "Task Name — A to Z",
  za: "Task Name — Z to A",
};
export const dueNames = {
  overdue: "Overdue",
  today: "Due Today",
  upcoming: "Upcoming",
  none: "No due date",
};
const link = z.union([id.unwrap(), z.literal("none")]);
export const maxFilterSelections = 100;
function multi(schema: z.ZodType<string, string>) {
  return z
    .string()
    .max(25 * maxFilterSelections)
    .transform((v) => v.split(","))
    .pipe(z.array(schema).min(1).max(maxFilterSelections))
    .transform((v) => Array.from(new Set(v)).join(","))
    .optional();
}
export const taskQuery = z.strictObject({
  layout: z.enum(["list", "board"]).optional(),
  column: z.enum(["TODO", "IN_PROGRESS", "COMPLETED"]).optional(),
  q: z.string().trim().max(120).optional(),
  view: z.enum(["mine", "all"]).optional(),
  status: multi(z.enum(["TODO", "IN_PROGRESS", "COMPLETED"])),
  priority: multi(z.enum(priorities)),
  categoryId: multi(link),
  assigneeId: z.union([link, z.literal("me")]).optional(),
  eventId: link.optional(),
  sort: z
    .enum(["newest", "oldest", "earliest", "latest", "high", "low", "az", "za"])
    .optional(),
  due: z.enum(["overdue", "today", "upcoming", "none"]).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
export type TaskQuery = z.output<typeof taskQuery>;
export type TaskStatus = keyof typeof statusNames;
export const boardColumns = Object.keys(statusNames) as TaskStatus[];
export function movement(from: TaskStatus, to: TaskStatus) {
  if (from === to) return "unchanged";
  if (from === "COMPLETED")
    return to === "IN_PROGRESS" ? "reopen" : "restricted";
  return to === "COMPLETED" ? "complete" : "direct";
}
export function matchesStatus(query: TaskQuery, status: TaskStatus) {
  return (
    (!query.status || query.status.split(",").includes(status)) &&
    !(query.due === "overdue" && status === "COMPLETED")
  );
}
export const layoutKey = (id: string) => "mmm-task-layout-" + id;
export type Option = { id: string; name: string; isDefault?: boolean };
export type Browse = number | TaskQuery;
export function taskPath(path: string, context: Browse) {
  const query = typeof context === "number" ? { page: context } : context;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (
      !v ||
      (k === "page" && v === 1) ||
      (k === "limit" && v === 10) ||
      (k === "sort" && v === "newest") ||
      (k === "view" && v === "all") ||
      (k === "assigneeId" && "view" in query && query.view === "mine")
    )
      continue;
    params.set(k, String(v));
  }
  return params.size ? path + "?" + params : path;
}
export function browse(params: Record<string, string | string[] | undefined>) {
  const result = taskQuery.safeParse(params);
  return result.success ? result.data : taskQuery.parse({});
}
export const categoryName = z
  .string()
  .transform((v) => v.normalize("NFKC").trim().replace(/\s+/g, " "))
  .pipe(z.string().min(1).max(80));
export type TaskCategory = {
  id: string;
  name: string;
  isDefault: boolean;
  archived: boolean;
  kind: "TASK";
  revision: number;
  count: number;
};
export function categoryTag(c: Pick<TaskCategory, "id" | "revision">) {
  return '"category-' + c.id + "-" + c.revision + '"';
}

export const unavailable = {
  categoryId:
    "This category is no longer available. Choose another category or leave the task uncategorized.",
  eventId:
    "This event is no longer available. Select another event or create the task without linking an event.",
  assigneeId:
    "This organizer is no longer available. Select another organizer or leave the task unassigned.",
};
