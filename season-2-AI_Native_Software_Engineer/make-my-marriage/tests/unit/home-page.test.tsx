import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import HomePage from "@/app/(marketing)/page";

test("the home page shows the Make My Marriage name and links to sign in", () => {
  const html = renderToStaticMarkup(<HomePage />);

  expect(html).toContain("Make My Marriage</h1>");
  expect(html).toMatch(/<a\b[^>]*href="\/login"[^>]*>Sign in/);
});
