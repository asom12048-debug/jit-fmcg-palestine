import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";
import { coverageDirectories, sharedCoverage } from "./coverage.config.mjs";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    globals: true,
    clearMocks: true,
    restoreMocks: true,
    include: ["tests/**/*.test.ts"],
    coverage: {
      ...sharedCoverage,
      include: ["src/lib/**/*.ts", "src/app/api/**/*.ts"],
      exclude: ["src/app/api/auth/**"],
      reportsDirectory: coverageDirectories.general,
    },
  },
});
