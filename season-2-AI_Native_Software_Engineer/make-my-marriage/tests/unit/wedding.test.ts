import { expect, test } from "vitest";
import { countdown } from "@/features/wedding/countdown";
import { weddingSchema } from "@/lib/contracts/wedding";
test("wedding dates use the local calendar at midnight, including past dates", () => {
  const now = new Date("2027-02-14T18:30:00Z");
  expect(countdown("2027-02-14", "Asia/Kolkata", now)).toBe(
    "1 day since your wedding",
  );
  expect(countdown("2027-02-15", "Asia/Kolkata", now)).toContain("Today");
  expect(countdown("2027-02-15", "UTC", now)).toBe("1 day to go");
});
test("wedding input rejects impossible dates, whitespace and client ownership fields", () => {
  const input = {
    brideName: " Meera ",
    groomName: "Aarav",
    name: "Our day",
    location: { country: "IN", city: "Jaipur", state: "Rajasthan" },
    weddingDate: "2028-02-29",
  };
  expect(weddingSchema.parse(input)).toMatchObject({
    brideName: "Meera",
    timezone: "Asia/Kolkata",
  });
  for (const change of [
    { description: "a".repeat(1001) },
    { brideName: " " },
    { creatorId: "someone" },
    { weddingDate: "2027-02-29" },
    { timezone: "invalid" },
    { location: { ...input.location, city: " " } },
  ])
    expect(weddingSchema.safeParse({ ...input, ...change }).success).toBe(
      false,
    );
});
