import { z } from "zod";
export const categoryName = z
  .string()
  .transform((v) => v.normalize("NFKC").trim().replace(/\s+/g, " "))
  .pipe(z.string().min(1).max(80));
export const expenseCategoryName = categoryName.pipe(z.string().max(50));
export type PlanningCategory = {
  id: string;
  name: string;
  isDefault: boolean;
  archived: boolean;
  kind: "TASK" | "EXPENSE";
  revision: number;
  count: number;
};
export function categoryTag(c: Pick<PlanningCategory, "id" | "revision">) {
  return '"category-' + c.id + "-" + c.revision + '"';
}
