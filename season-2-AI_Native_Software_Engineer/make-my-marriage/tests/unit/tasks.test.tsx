import { TaskActions } from "@/features/tasks/actions";
import { roleName } from "@/features/events/coordinator";
import type { TaskData } from "@/server/modules/tasks/service";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { CreateTask } from "@/features/tasks/create-task";
import { TaskList } from "@/features/tasks/list";

const viewer = { current: "me", timezone: "Asia/Kolkata" };
function expectReturnLinks(html: string, path: string) {
  // Back and both breakpoint-specific Cancel links must share a destination.
  const links = Array.from(
    html.matchAll(/<a [^>]*href="([^"]+)"/g),
    (m) => m[1],
  );
  expect(links).toEqual([path, path, path]);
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
