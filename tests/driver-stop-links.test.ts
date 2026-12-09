import { describe, expect, it } from "vitest";
import { customerDialLink, driverStopLinks } from "../src/lib/driver-stop-links";

const saved = { latitude: 31.9, longitude: 35.2 };
const registered = { latitude: 32, longitude: 35 };
const absent = { latitude: null, longitude: null };

describe("driver stop links", () => {
 it("uses one location for the pin, directions and preview without sharing the phone", () => {
  const result = driverStopLinks(saved, registered, "+12025550123");
  expect(result.gpsStatus).toBe("order");
  expect(result.dial).toBe("tel:+12025550123");
  const preview = new URL(result.preview!);
  expect(preview.protocol).toBe("https:");
  expect(preview.host).toBe("www.openstreetmap.org");
  expect(preview.searchParams.get("marker")).toBe("31.9,35.2");
  expect(new URL(result.directions!.href).searchParams.get("destination")).toBe("31.9,35.2");
  const pin = new URL(result.googleMaps!);
  expect(pin.protocol).toBe("https:");
  expect(pin.host).toBe("www.google.com");
  expect(pin.pathname).toBe("/maps/search/");
  expect(pin.searchParams.get("api")).toBe("1");
  expect(pin.searchParams.get("query")).toBe("31.9,35.2");
  for (const url of [result.preview, result.directions?.href, result.googleMaps]) expect(url).not.toContain("12025550123");
 });
 it("labels the registration fallback and omits links without valid coordinates", () => {
  const result = driverStopLinks(absent, registered, null);
  expect(result.gpsStatus).toBe("registration");
  expect(new URL(result.googleMaps!).searchParams.get("query")).toBe("32,35");
  expect(driverStopLinks(absent, absent, null)).toEqual({ directions: null, dial: null, preview: null, googleMaps: null, gpsStatus: "missing" });
 });
 it("rejects malformed values instead of opening an unsafe dial string", () => {
  for (const phone of [null, "", "tel:+12025550123", "+12025550123,123", "052"]) expect(customerDialLink(phone)).toBeNull();
 });
});
