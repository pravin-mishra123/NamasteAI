import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { WeddingForm } from "@/features/wedding/form";
import { Overview } from "@/features/wedding/overview";
import { Navigation } from "@/features/wedding/navigation";
import { SidebarProvider } from "@/features/wedding/sidebar";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

test.each([true, false])(
  "the organizer header links home and reflects the saved sidebar state (collapsed=%s)",
  (collapsed) => {
    const html = renderToStaticMarkup(
      <SidebarProvider initialCollapsed={collapsed}>
        <Navigation
          expenses
          name="Wedding"
          summary="Jaipur"
          user={{
            id: "a",
            name: "Organizer",
            email: "user@example.com",
            weddingId: "w",
            role: "ADMIN",
          }}
        />
      </SidebarProvider>,
    );
    expect(html).toContain(`data-collapsed="${collapsed}"`);
    expect(html).toContain(`aria-expanded="${!collapsed}"`);
    expect(html).toContain(collapsed ? "Expand sidebar" : "Collapse sidebar");
    expect(html).toMatch(/<a href="\/expenses"[^>]*aria-current="page"/);
    expect(html).toMatch(
      /<header[^>]*>.*?<a href="\/"[^>]*><svg[^>]*>.*?<\/svg><span[^>]*>Make My Marriage<\/span><\/a>/,
    );
  },
);

test("both wedding forms prevent native GET submissions before hydration", () => {
  const setup = renderToStaticMarkup(<WeddingForm />);
  const overview = renderToStaticMarkup(
    <SidebarProvider initialCollapsed={false}>
      <Overview
        user={{
          id: "a",
          name: "Organizer",
          email: "user@example.com",
          weddingId: "w",
          role: "ADMIN",
        }}
        initial={{
          id: "w",
          revision: 0,
          name: "Wedding",
          brideName: "A",
          groomName: "B",
          weddingDate: "2029-01-01",
          timezone: "Europe/Paris",
          location: { city: "Paris", country: "FR" },
        }}
        status="DRAFT"
        eventCount={0}
      />
    </SidebarProvider>,
  );
  for (const html of [setup, overview]) {
    expect(html).toMatch(/<form[^>]*method="post"/);
    expect(html).toMatch(
      /<button(?=[^>]*type="submit")(?=[^>]*disabled)[^>]*>/,
    );
  }
  expect(overview).toContain("Paris, FR");
  const locationFields = Array.from(
    overview.matchAll(/name="(city|country|state|venueName)"/g),
    (match) => match[1],
  );
  expect(locationFields).toEqual(["country", "state", "city", "venueName"]);
  expect(overview).toMatch(/<option[^>]*value="FR"[^>]*selected/);
});
