import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { WeddingForm } from "@/features/wedding/form";
import { Overview } from "@/features/wedding/overview";
import { Navigation } from "@/features/wedding/navigation";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

test("the organizer header links the rings and brand name to the homepage", () => {
  const html = renderToStaticMarkup(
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
    />,
  );
  expect(html).toMatch(
    /<header[^>]*>.*?<a href="\/"[^>]*><svg[^>]*>.*?<\/svg><span[^>]*>Make My Marriage<\/span><\/a>/,
  );
});

test("both wedding forms prevent native GET submissions before hydration", () => {
  const setup = renderToStaticMarkup(<WeddingForm />);
  const overview = renderToStaticMarkup(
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
    />,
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
