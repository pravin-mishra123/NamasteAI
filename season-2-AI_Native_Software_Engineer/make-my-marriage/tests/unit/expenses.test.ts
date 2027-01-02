import { dates, periods } from "@/features/expenses/periods";
import { historyPath, reportPath, reportQuery } from "@/lib/contracts/expenses";
import { amountInWords, numberInWords } from "@/features/expenses/words";
import { expect, test } from "vitest";
import {
  parseAmount,
  rupees,
  expenseCreate,
  expenseQuery,
  expensePath,
  expenseBrowse,
  removeExpenseFilter,
} from "@/lib/contracts/expenses";
test.each(["categoryId", "eventId"] as const)(
  "rapid %s removals use the latest requested selection",
  (field) => {
    const ids = ["a", "b", "c"].map((letter) => letter.repeat(24));
    const chips = ids.map((id) => ({ field, id }));
    let requested = expenseQuery.parse({
      [field]: ids.join(","),
      q: "flowers",
      sort: "high",
      start: "2027-01-02",
    });
    for (const chip of [chips[0], chips[1], chips[0]]) {
      requested = { ...requested, ...removeExpenseFilter(requested, chip) };
    }
    expect(requested).toMatchObject({
      [field]: ids[2],
      q: "flowers",
      sort: "high",
      start: "2027-01-02",
    });
    expect(removeExpenseFilter(requested, chips[2])[field]).toBeUndefined();
  },
);
test("expense entry converts exact decimal INR amounts into safe integer paise", () => {
  expect(parseAmount("1,25,45,678.50")).toBe(1254567850);
  expect(parseAmount("0.29")).toBe(29);
  expect(parseAmount("10.1")).toBe(1010);
  expect(parseAmount("90071992547409.91")).toBe(Number.MAX_SAFE_INTEGER);
  for (const invalid of [
    "",
    "  ",
    "-1",
    "0",
    "0.00",
    "1e6",
    "1,0",
    "20.001",
    "90071992547409.92",
  ])
    expect(typeof parseAmount(invalid)).toBe("string");
});
test("rupee formatting preserves paise, Indian grouping and totals larger than safe integers", () => {
  expect(rupees(0)).toBe("₹0");
  expect(rupees(1)).toBe("₹0.01");
  expect(rupees(48050000)).toBe("₹4,80,500");
  expect(rupees("1254567850")).toBe("₹1,25,45,678.50");
  expect(rupees("9007199254740993")).toBe("₹9,00,71,99,25,47,409.93");
});
test("expense payload rejects invalid dates, blank names and client-supplied identity", () => {
  const input = {
    title: "Venue",
    categoryId: "a".repeat(24),
    amountPaise: 1,
    expenseDate: "2028-02-29",
    paidBy: "Family",
  };
  expect(expenseCreate.safeParse(input).success).toBe(true);
  for (const patch of [
    { title: " " },
    { paidBy: " " },
    { expenseDate: "2027-02-29" },
    { amountPaise: 1.1 },
    { amountPaise: 0 },
    { createdBy: "Admin" },
    { weddingId: "other" },
    { notes: "x".repeat(2001) },
  ])
    expect(expenseCreate.safeParse({ ...input, ...patch }).success).toBe(false);
});
test("expense browsing preserves search and filter context through details and rejects invalid ranges", () => {
  const id = "ABCDEF".repeat(4);
  const query = expenseQuery.parse({
    q: "A&B [gold]",
    categoryId: id + "," + id,
    eventId: "none," + id,
    sort: "low",
    start: "2027-01-01",
    end: "2027-01-01",
    page: 3,
  });
  expect(query.categoryId).toBe(id.toLowerCase());
  const url = new URL(
    expensePath("/expenses/new", query, true),
    "http://localhost",
  );
  expect(expenseBrowse(Object.fromEntries(url.searchParams))).toEqual(query);
  for (const extra of [
    { sort: "other" },
    { eventId: "unknown" },
    { categoryId: Array(101).fill(id).join(",") },
    { start: "2027-01-02" },
    { end: "2027-02-29" },
    { q: "a".repeat(121) },
  ])
    expect(expenseQuery.safeParse({ ...query, ...extra }).success).toBe(false);
});
test("expense counts and INR amounts use Indian number words without rounding paise", () => {
  expect(numberInWords(121)).toBe("one hundred twenty one");
  expect(amountInWords(12100)).toBe("one hundred twenty one rupees");
  expect(amountInWords(0)).toBe("zero rupees");
  expect(amountInWords(101)).toBe("one rupee and one paisa");
  expect(amountInWords(19)).toBe("nineteen paise");
  expect(amountInWords(1234567890)).toBe(
    "one crore twenty three lakh forty five thousand six hundred seventy eight rupees and ninety paise",
  );
  expect(amountInWords("10000000000000001")).toBe(
    "one hundred lakh crore rupees and one paisa",
  );
});
test("analytics uses inclusive calendar dates, Monday weeks and clips drill-downs to the selected range", () => {
  expect(dates("2028-02-29")[1]).toMatchObject({
    start: "2028-02-23",
    end: "2028-02-29",
  });
  const days = [
    { id: "2027-01-03", count: 2, paise: "9007199254740991" },
    { id: "2027-01-04", count: 1, paise: "12" },
  ];
  const weekly = periods(days, {
    start: "2027-01-02",
    end: "2027-01-05",
    interval: "weekly",
  });
  expect(weekly.length).toBe(2);
  expect(weekly.at(0)).toMatchObject({
    start: "2027-01-02",
    end: "2027-01-03",
    count: 2,
  });
  expect(weekly.at(1)).toMatchObject({
    start: "2027-01-04",
    end: "2027-01-05",
    paise: "12",
  });
  expect(periods(days, {}).at(0)).toMatchObject({
    count: 3,
    paise: "9007199254741003",
  });
  const daily = periods(days, { interval: "daily", start: "2027-01-01" });
  expect(daily.at(1)).toMatchObject({ count: 0, paise: "0" });
});
test("report links preserve filters without accepting external return destinations", () => {
  const q = reportQuery({
    eventId: "none",
    interval: "daily",
    start: "2027-01-03",
    breakdown: "categories",
  })!;
  const url = new URL(
    historyPath(q, { categoryId: "a".repeat(24) }),
    "https://example.org",
  );
  expect(expenseBrowse(Object.fromEntries(url.searchParams))).toMatchObject({
    eventId: "none",
    categoryId: "a".repeat(24),
    start: q.start,
    report: reportPath(q),
  });
  expect(expenseBrowse({ source: "//example.org" }).source).toBeUndefined();
  expect(
    reportQuery({ start: "2027-03-01", end: "2027-02-28" }),
  ).toBeUndefined();
});
