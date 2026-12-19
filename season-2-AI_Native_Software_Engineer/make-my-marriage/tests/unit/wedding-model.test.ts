import mongoose from "mongoose";
import { expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));

test("development reload replaces the old model that required state and country", async () => {
  vi.stubEnv("NODE_ENV", "development");
  try {
    const stale = mongoose.model(
      "Wedding",
      new mongoose.Schema({
        location: {
          state: { type: String, required: true },
          country: { type: String, required: true },
        },
      }),
    );
    const { Wedding } = await import("@/server/modules/wedding/models");
    expect(Wedding).not.toBe(stale);
    const wedding = new Wedding({
      name: "Our wedding",
      brideName: "Meera",
      groomName: "Aarav",
      creatorId: new mongoose.Types.ObjectId(),
      weddingDate: "2029-01-02",
      timezone: "Asia/Kolkata",
      location: { city: "Jaipur" },
      description: "Welcome",
    });
    await wedding.validate();
    expect(wedding.description).toBe("Welcome");
  } finally {
    vi.unstubAllEnvs();
    mongoose.deleteModel(/^(Wedding|Category|Website)$/);
  }
});
