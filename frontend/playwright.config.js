import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e", outputDir: "./test-results", workers: 1, fullyParallel: false,
  retries: 0, timeout: 30000, reporter: "list",
  use: { channel: "chrome", headless: true, trace: "off" },
});
