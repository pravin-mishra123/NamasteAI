import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: [
      mode === "integration"
        ? "tests/integration/**/*.test.ts"
        : "tests/unit/**/*.test.{ts,tsx}",
    ],
  },
}));
