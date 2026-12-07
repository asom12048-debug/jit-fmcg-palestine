import { defineConfig } from "vitest/config";
import {
  coverageDirectories,
  fingerprintCoverageThresholds,
  sharedCoverage,
} from "./coverage.config.mjs";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/prisma-client-fingerprint.test.ts"],
    coverage: {
      ...sharedCoverage,
      include: ["scripts/prisma-client.mjs"],
      reportsDirectory: coverageDirectories.fingerprint,
      thresholds: fingerprintCoverageThresholds,
    },
  },
});
