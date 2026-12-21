import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import HomePage from "@/app/(marketing)/page";

const account = vi.hoisted(() => vi.fn());
vi.mock("@/server/auth/session", () => ({ currentAccount: account }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
account.mockResolvedValue(null);
const html = renderToStaticMarkup(await HomePage());

test.each([
  [null, "/onboarding", "Continue setup"],
  ["wedding-id", "/dashboard", "Go to dashboard"],
])(
  "homepage shows the signed-in destination for wedding %s",
  async (weddingId, destination, label) => {
    account.mockResolvedValueOnce({ weddingId });
    const signedIn = renderToStaticMarkup(await HomePage());
    expect(signedIn).not.toMatch(/href="\/(login|signup)"/);
    for (const section of ["header", "main", "footer"]) {
      const markup = signedIn
        .split("<" + section)[1]
        .split("</" + section + ">")[0];
      expect(markup).toContain('href="' + destination + '"');
      expect(markup).toContain(label);
    }
  },
);

test("the public homepage connects visitors to account entry points", () => {
  expect(html).toContain("Make My Marriage");
  expect(html).toContain("Your entire wedding.");
  expect(html).toContain('href="/login"');
  expect(html).toContain('href="/signup"');
  expect(html).not.toContain('href="/dashboard"');
});

test("each homepage section link has exactly one target", () => {
  const targets = Array.from(
    html.matchAll(/href="#([^"]+)"/g),
    (match) => match[1],
  );
  expect(targets).toContain("features");
  for (const target of targets)
    expect(html.split(' id="' + target + '"')).toHaveLength(2);
});

test("the demo describes V1 and keeps unverified claims out of production markup", () => {
  expect(html).toContain("Recorded expenses");
  expect(html).toContain("Try a sample RSVP");
  expect(html).not.toMatch(
    /budget|real.time|airport transfer|room allocation|4,000\+|99\.9%|4\.9\/5/i,
  );
});
