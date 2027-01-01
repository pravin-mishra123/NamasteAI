import { expect, test } from "vitest";
import { parseAmount, rupees, expenseCreate } from "@/lib/contracts/expenses";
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
