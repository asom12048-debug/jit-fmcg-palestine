export const coverageReporters = ["text", "json-summary", "html"];

export const sharedCoverage = {
  provider: "v8",
  reporter: coverageReporters,
  reportOnFailure: true,
};

export const fingerprintCoverageThresholds = {
  lines: 75,
  statements: 75,
  functions: 70,
  branches: 70,
};

export const forcedFailureCoverageThresholds = {
  lines: 100,
  statements: 100,
  functions: 100,
  branches: 100,
};

export const coverageDirectories = {
  general: "coverage",
  fingerprint: "coverage/prisma-fingerprint",
  thresholdFailure: "coverage/prisma-fingerprint-threshold-failure",
};
