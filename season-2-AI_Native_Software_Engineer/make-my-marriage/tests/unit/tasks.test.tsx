import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { CreateTask } from "@/features/tasks/create-task";
import { TaskList } from "@/features/tasks/list";

const viewer = { current: "me", timezone: "Asia/Kolkata" };
test("the empty checklist offers task creation without pagination", () => {
  const html = renderToStaticMarkup(
    <TaskList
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
  expect(html.match(/href="\/tasks"/g)).toHaveLength(2);
});

test("Add Task carries page two through both Back to Tasks and Cancel", () => {
  const list = renderToStaticMarkup(
    <TaskList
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
  expect(form.match(/href="\/tasks\?page=2"/g)).toHaveLength(2);
});
