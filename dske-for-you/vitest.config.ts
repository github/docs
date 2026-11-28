import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(process.cwd(), "."),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: ["reference/**", "node_modules/**"],
    setupFiles: ["tests/setup.ts"],
    // Integration files share one test database, so files run one at a time.
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
