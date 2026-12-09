import { describe, expect, it } from "vitest";
import { customerDialLink, driverStopLinks } from "../src/lib/driver-stop-links";

const saved = { latitude: 31.9, longitude: 35.2 };
const registered = { latitude: 32, longitude: 35 };
const absent = { latitude: null, longitude: null };

describe("driver stop links", () => {
 it("uses the same saved point for navigation and on-demand map, without putting the phone in either URL", () => {
  const result = driverStopLinks(saved, registered, "+12025550123");
  expect(result.dial).toBe("tel:+12025550123");
  expect(new URL(result.preview!).searchParams.get("marker")).toBe("31.9,35.2");
  expect(new URL(result.directions!.href).searchParams.get("destination")).toBe("31.9,35.2");
  expect(result.preview).not.toContain("12025550123");
  expect(result.directions?.href).not.toContain("12025550123");
 });
 it("falls back to registration and leaves the map unavailable when neither source is usable", () => {
  expect(new URL(driverStopLinks(absent, registered, null).preview!).searchParams.get("marker")).toBe("32,35");
  expect(driverStopLinks(absent, absent, null)).toEqual({ directions: null, dial: null, preview: null });
 });
 it("rejects malformed values instead of opening an unsafe dial string", () => {
  for (const phone of [null, "", "tel:+12025550123", "+12025550123,123", "052"]) expect(customerDialLink(phone)).toBeNull();
 });
});
