import {
  browse,
  movement,
  matchesStatus,
  taskPath,
  taskQuery,
  maxFilterSelections,
} from "@/lib/contracts/tasks";
import { categoryName } from "@/lib/contracts/categories";
import { TaskActions } from "@/features/tasks/actions";
import { roleName } from "@/features/events/coordinator";
import type { TaskData } from "@/server/modules/tasks/service";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { CreateTask } from "@/features/tasks/create-task";
import { TaskList } from "@/features/tasks/list";
import { TaskProgress } from "@/features/tasks/progress";
import { starterIds } from "@/lib/contracts/starter";

test("starter catalogue IDs are unique and dashboard links open the matching checklist", () => {
  expect(new Set(starterIds).size).toBe(32);
  expect(starterIds).toHaveLength(32);
  const empty = renderToStaticMarkup(
    <TaskProgress
      summary={{
        total: 0,
        totals: { TODO: 0, IN_PROGRESS: 0, COMPLETED: 0 },
        percent: 0,
        overdue: 0,
        upcoming: [],
      }}
    />,
  );
  expect(empty).toContain("/tasks/starter");
  expect(empty).not.toContain("progressbar");
  const html = renderToStaticMarkup(
    <TaskProgress
      summary={{
        total: 4,
        totals: { TODO: 2, IN_PROGRESS: 1, COMPLETED: 1 },
        percent: 25,
        overdue: 1,
        upcoming: [
          {
            id: "abc",
            title: "Venue",
            status: "TODO",
            priority: "MEDIUM",
            assignee: undefined,
            when: "Today",
          },
        ],
      }}
    />,
  );
  for (const url of [
    "?status=TODO",
    "?status=IN_PROGRESS",
    "?status=COMPLETED",
    "?due=overdue",
    "/abc",
  ])
    expect(html).toContain("/tasks" + url);
  expect(html).toContain("25% completed");
});

const viewer = { current: "me", timezone: "Asia/Kolkata" };
test("board transitions require confirmation for completion and reopening", () => {
  for (const status of ["TODO", "IN_PROGRESS", "COMPLETED"] as const)
    expect(movement(status, status)).toBe("unchanged");
  expect(movement("TODO", "IN_PROGRESS")).toBe("direct");
  expect(movement("IN_PROGRESS", "TODO")).toBe("direct");
  expect(movement("TODO", "COMPLETED")).toBe("complete");
  expect(movement("IN_PROGRESS", "COMPLETED")).toBe("complete");
  expect(movement("COMPLETED", "IN_PROGRESS")).toBe("reopen");
  expect(movement("COMPLETED", "TODO")).toBe("restricted");
});
test("board navigation preserves the list context and checks filtered destinations", () => {
  const query = taskQuery.parse({
    layout: "board",
    column: "IN_PROGRESS",
    status: "TODO,IN_PROGRESS",
    q: "Rings",
    view: "mine",
    sort: "low",
    page: 3,
  });
  const url = new URL(taskPath("/tasks/abc/edit", query), "http://localhost");
  expect(browse(Object.fromEntries(url.searchParams))).toEqual(query);
  expect(matchesStatus(query, "COMPLETED")).toBe(false);
  expect(matchesStatus(query, "TODO")).toBe(true);
  expect(matchesStatus(browse({ due: "overdue" }), "COMPLETED")).toBe(false);
  expect(taskQuery.safeParse({ layout: "other" }).success).toBe(false);
});
test("category filter preserves the full selection at the limit and counts Uncategorized", () => {
  const ids = Array.from({ length: maxFilterSelections }, (_, i) =>
    i.toString(16).padStart(24, "0"),
  );
  const query = taskQuery.parse({
    q: "Gold",
    status: "TODO",
    categoryId: ids.join(","),
  });
  const url = new URL(taskPath("/tasks", query), "http://localhost");
  expect(browse(Object.fromEntries(url.searchParams))).toEqual(query);
  expect(
    taskQuery.safeParse({ ...query, categoryId: ["none", ...ids].join(",") })
      .success,
  ).toBe(false);
});
function expectReturnLinks(html: string, path: string) {
  // Back and both breakpoint-specific Cancel links must share a destination.
  const links = Array.from(
    html.matchAll(/<a [^>]*href="([^"]+)"/g),
    (m) => m[1],
  );
  expect(links.filter((link) => !link.startsWith("/tasks/categories"))).toEqual(
    [path, path, path],
  );
}
test("task assignee labels distinguish creator, co-admin and manager", () => {
  expect(roleName({ role: "ADMIN", isCreator: true })).toBe("Wedding Creator");
  expect(roleName({ role: "ADMIN", isCreator: false })).toBe("Co-Admin");
  expect(roleName({ role: "MANAGER", isCreator: false })).toBe("Manager");
});
test("the empty checklist offers task creation without pagination", () => {
  const html = renderToStaticMarkup(
    <TaskList
      weddingId="wedding"
      {...viewer}
      data={[]}
      pagination={{ page: 1, limit: 10, total: 0, totalPages: 0 }}
    />,
  );
  expect(html).toContain('href="/tasks/new"');
  expect(html).toContain("Create Your First Task");
  expect(html).not.toContain("?page=");
});
test("new tasks default to medium priority and use a POST form before hydration", () => {
  const html = renderToStaticMarkup(
    <CreateTask {...viewer} weddingId="wedding" categories={[]} />,
  );
  expect(html).toContain('method="post"');
  expect(html).toMatch(/aria-pressed="true"[^>]*>Medium</);
  expect(html).toContain("Unassigned");
  expectReturnLinks(html, "/tasks");
});

test("Add Task carries page two through both Back to Tasks and Cancel", () => {
  const list = renderToStaticMarkup(
    <TaskList
      weddingId="wedding"
      {...viewer}
      data={[]}
      pagination={{ page: 2, limit: 10, total: 11, totalPages: 2 }}
    />,
  );
  expect(list).toContain('href="/tasks/new?page=2"');
  const form = renderToStaticMarkup(
    <CreateTask
      {...viewer}
      weddingId="wedding"
      categories={[]}
      returnPage={2}
    />,
  );
  expectReturnLinks(form, "/tasks?page=2");
});
const sample: TaskData = {
  id: "0123456789abcdef01234567",
  title: "Finalize flowers",
  revision: 2,
  status: "IN_PROGRESS",
  priority: "HIGH",
  dueAt: "2027-02-11T21:00:00Z",
  overdue: false,
  createdAt: "2027-01-12T00:00:00Z",
  updatedAt: "2027-01-12T00:00:00Z",
  createdBy: "Priya",
  completedAt: undefined,
  description: "Confirm bouquet",
  category: undefined,
  categoryId: undefined,
  event: undefined,
  eventId: undefined,
  assignee: undefined,
  assigneeId: undefined,
  assigneeRole: undefined,
  assigneeIsCreator: undefined,
};
test("editing uses the wedding-local day and returns to the same task and page", () => {
  const html = renderToStaticMarkup(
    <CreateTask
      {...viewer}
      initial={sample}
      weddingId="wedding"
      returnPage={2}
      categories={[]}
    />,
  );
  expect(html).toContain('value="2027-02-12"');
  expect(html).toContain('value="Finalize flowers"');
  expect(html).toContain("Save Changes");
  expectReturnLinks(html, "/tasks/" + sample.id + "?page=2");
  const footer = html.slice(
    html.indexOf("</fieldset>", html.indexOf(">Status")),
  );
  expect(footer).toMatch(
    /sm:block[^>]*>Cancel<\/a>.*Save Changes<\/button>.*sm:hidden[^>]*>Cancel<\/a>/,
  );
});
test("completed tasks have reopening instead of edit and completion controls", () => {
  const props = { current: "me", weddingId: "wedding", page: 2, details: true };
  const active = renderToStaticMarkup(<TaskActions {...props} task={sample} />);
  expect(active).toContain("/edit?page=2");
  expect(active).toContain("Mark as Completed");
  const done = renderToStaticMarkup(
    <TaskActions {...props} task={{ ...sample, status: "COMPLETED" }} />,
  );
  expect(done).toContain("Reopen Task");
  expect(done).not.toContain("Edit Task");
  expect(done).not.toContain("Change status");
});

test("opening a completed task directly redirects to details on the original page", () => {
  expect(() =>
    renderToStaticMarkup(
      <CreateTask
        {...viewer}
        initial={{ ...sample, status: "COMPLETED" }}
        weddingId="wedding"
        returnPage={2}
        categories={[]}
      />,
    ),
  ).toThrow(
    expect.objectContaining({
      digest: expect.stringContaining("/tasks/" + sample.id + "?page=2;"),
    }),
  );
});
test("combined task filters survive navigation without contradictory assignees", () => {
  const query = taskQuery.parse({
    q: "  Gifts & flowers  ",
    view: "mine",
    assigneeId: "none",
    sort: "high",
    priority: "LOW,HIGH,LOW",
    status: "TODO,IN_PROGRESS",
    categoryId: "none",
    page: 3,
  });
  const href = taskPath("/tasks/new", query);
  const params = new URL(href, "http://localhost").searchParams;
  expect(params.has("assigneeId")).toBe(false);
  expect(browse(Object.fromEntries(params))).toEqual({
    ...query,
    assigneeId: undefined,
    q: "Gifts & flowers",
    priority: "LOW,HIGH",
  });
  expect(taskQuery.safeParse({ priority: "HIGH,unknown" }).success).toBe(false);
  expect(taskQuery.safeParse({ categoryId: "bad" }).success).toBe(false);
  expect(taskPath("/tasks", browse({ page: "-3" }))).toBe("/tasks");
});
test("task category names normalize whitespace and enforce the display limit", () => {
  expect(categoryName.parse("  Bridal    gifts ")).toBe("Bridal gifts");
  expect(categoryName.safeParse(" ".repeat(5)).success).toBe(false);
  expect(categoryName.safeParse("a".repeat(81)).success).toBe(false);
});
test("editing a task keeps an archived category visible and preserves list filters", () => {
  const html = renderToStaticMarkup(
    <CreateTask
      {...viewer}
      weddingId="wedding"
      initial={{ ...sample, categoryId: "abc", category: "Rituals" }}
      categories={[]}
      returnPage={browse({ view: "mine", sort: "high" })}
    />,
  );
  expect(html).toContain("Rituals (archived)");
  expect(html).toContain("?view=mine&amp;sort=high");
});
