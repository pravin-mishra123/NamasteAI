import "server-only";
import { z } from "zod";
import {
  categoryName,
  expenseCategoryName,
  categoryTag,
  type PlanningCategory,
} from "@/lib/contracts/categories";
import { taskQuery } from "@/lib/contracts/tasks";
import {
  categoryKind,
  categories,
  writeCategory,
} from "../modules/wedding/categories";
import { organizerAccess } from "./organizer-access";
import { responses, readJson } from "./json";

const kinds = z.enum(["TASK", "EXPENSE"]);
const create = z.strictObject({ kind: kinds, name: categoryName });
const rename = create.pick({ name: true });
export async function categoryRequest(request: Request, id?: string) {
  const { ok, list, fail, noContent } = responses();
  const missing = () =>
    fail(404, "NOT_FOUND", "This category is no longer available.");
  function success(c: PlanningCategory, status = 200) {
    const res = ok(c, status);
    res.headers.set("ETag", categoryTag(c));
    return res;
  }
  try {
    const access = await organizerAccess(request, fail);
    if (access instanceof Response) return access;
    const { wedding, user } = access;
    if (id !== undefined && !/^[0-9a-f]{24}$/.test(id)) return missing();
    const target = id ? await categoryKind(wedding.id, id) : undefined;
    if (id && !target) return missing();
    let kind: PlanningCategory["kind"] = target ?? "TASK";
    if (request.method === "GET") {
      if (id) {
        const [row] = await categories(wedding.id, id, kind);
        return row ? success(row) : missing();
      }
      const params = z
        .strictObject({
          kind: kinds.default("TASK"),
          page: taskQuery.shape.page,
          limit: taskQuery.shape.limit,
        })
        .safeParse(Object.fromEntries(new URL(request.url).searchParams));
      if (!params.success)
        return fail(
          400,
          "VALIDATION_ERROR",
          "Check the category type and page.",
        );
      const { page, limit } = params.data;
      const rows = await categories(
        wedding.id,
        undefined,
        params.data.kind,
        params.data.kind === "EXPENSE",
      );
      return list(rows.slice((page - 1) * limit, page * limit), {
        page,
        limit,
        total: rows.length,
        totalPages: Math.ceil(rows.length / limit),
      });
    }
    const tag = request.headers.get("If-Match");
    if (id && !tag)
      return fail(
        428,
        "PRECONDITION_REQUIRED",
        "Refresh categories before saving.",
      );
    let name: string | undefined;
    if (request.method !== "DELETE") {
      if (
        !/^application\/json(?:;|$)/i.test(
          request.headers.get("content-type") ?? "",
        )
      )
        return fail(415, "UNSUPPORTED_MEDIA_TYPE", "Send JSON.");
      const body = await readJson(request);
      if (body.status !== 200)
        return fail(body.status, "INVALID_BODY", "Invalid request.");
      const parsed = (id ? rename : create).safeParse(body.value);
      if (!parsed.success)
        return fail(
          400,
          "VALIDATION_ERROR",
          "Enter a category name of up to 80 characters.",
        );
      name = parsed.data.name;
      if ("kind" in parsed.data) kind = kinds.parse(parsed.data.kind);
      if (kind === "EXPENSE" && !expenseCategoryName.safeParse(name).success)
        return fail(
          400,
          "VALIDATION_ERROR",
          "Enter a category name of up to 50 characters.",
        );
    }
    const result = await writeCategory(user, wedding.id, id, name, tag, kind);
    if (result === "missing") return missing();
    if (result === "stale")
      return fail(
        412,
        "CATEGORY_CHANGED",
        "Another organizer changed this category. Refresh and try again.",
      );
    if (result === "protected" || result === "denied")
      return fail(403, "FORBIDDEN", "This category cannot be changed.");
    return name ? success(result, id ? 200 : 201) : noContent();
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 11000)
      return fail(
        409,
        "DUPLICATE_CATEGORY",
        "A category with this name already exists, including archived categories.",
      );
    return fail(
      503,
      "UNAVAILABLE",
      "We couldn’t save or load your categories. Please try again.",
    );
  }
}
