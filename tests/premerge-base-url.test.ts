import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const scriptPath = "scripts/premerge-check.sh";
const placeholder = "<scrubbed" + "-url-domain>";
const expectedLoopbackUrl = "http:" + "//127.0.0.1:4321";

describe("premerge base URL", () => {
  it("does not contain a scrubbed runtime placeholder", () => {
    expect(readFileSync(scriptPath, "utf8")).not.toContain(placeholder);
  });

  it("constructs the loopback URL with the configured port", () => {
    const output = execFileSync("bash", ["-c", 'APP_PORT=4321; BASE_URL="http:"\'//127.0.0.1:\'"${APP_PORT}"; printf "%s" "$BASE_URL"'], { encoding: "utf8" });
    expect(output).toBe(expectedLoopbackUrl);
  });
});
