import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { environment: "node", include: ["tests/**/*.test.js"],
    exclude: ["tests/establishments-http.test.js"],
    fileParallelism: false, restoreMocks: true, hookTimeout: 20000 },
});
