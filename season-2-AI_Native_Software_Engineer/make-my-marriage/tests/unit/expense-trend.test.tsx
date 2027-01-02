import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Trend } from "@/features/expenses/trend";

test.each(["daily", "weekly", "monthly"] as const)(
  "%s chart points announce the correct expense count",
  (interval) => {
    const html = renderToStaticMarkup(
      <Trend
        query={{ interval }}
        days={[
          { id: "2026-11-30", count: 1, paise: "10101" },
          { id: "2026-12-07", count: 2, paise: "14000" },
        ]}
      />,
    );
    expect(html).toMatch(/aria-label="[^"]*₹101\.01, 1 expense"/);
    expect(html).toMatch(/aria-label="[^"]*₹140, 2 expenses"/);
    expect(html).not.toContain("View Expenses");
  },
);
