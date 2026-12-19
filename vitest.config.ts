import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";
import { coverageDirectories, sharedCoverage } from "./coverage.config.mjs";

export default defineConfig({
  plugins: [tsconfigPaths()],
  // Resolve source aliases for root-level imports such as middleware.ts, too.
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    globals: true,
    clearMocks: true,
    restoreMocks: true,
    // Include domain tests as well as the existing root test suite.
    // PostgreSQL integration tests opt in to a disposable database via env flags.
    include: ["tests/**/*.test.ts", "src/modules/**/*.test.ts"],
    coverage: {
      ...sharedCoverage,
      include: ["src/lib/**/*.ts", "src/app/api/**/*.ts"],
      exclude: ["src/app/api/auth/**"],
      reportsDirectory: coverageDirectories.general,
    },
  },
});
