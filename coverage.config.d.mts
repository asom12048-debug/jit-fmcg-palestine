import type { CoverageV8Options } from "vitest";

export const coverageReporters: CoverageV8Options["reporter"];
export const sharedCoverage: {
  readonly provider: "v8";
  readonly reporter: CoverageV8Options["reporter"];
  readonly reportOnFailure: boolean;
};
export const fingerprintCoverageThresholds: {
  readonly lines: number;
  readonly statements: number;
  readonly functions: number;
  readonly branches: number;
};
export const forcedFailureCoverageThresholds: {
  readonly lines: number;
  readonly statements: number;
  readonly functions: number;
  readonly branches: number;
};
export const coverageDirectories: {
  readonly general: string;
  readonly fingerprint: string;
  readonly thresholdFailure: string;
};
