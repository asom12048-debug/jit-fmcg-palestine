import { describe, expect, it } from "vitest";
import { googleMapsDirectionsUrl } from "@/lib/google-maps-url";

const GOOGLE_MAPS_ORIGIN = "https:" + "//www.google.com";

describe("Google Maps directions URL", () => {
  it("builds a valid HTTPS directions URL with encoded coordinates", () => {
    const value = googleMapsDirectionsUrl(32.2211, 35.2544);
    expect(value).not.toBeNull();
    const url = new URL(value!);
    expect(url.origin).toBe(GOOGLE_MAPS_ORIGIN);
    expect(url.pathname).toBe("/maps/dir/");
    expect(url.searchParams.get("api")).toBe("1");
    expect(url.searchParams.get("destination")).toBe("32.2211,35.2544");
  });

  it.each([
    [91, 35], [-91, 35], [32, 181], [32, -181], [Number.NaN, 35], [32, Number.POSITIVE_INFINITY],
  ])("rejects invalid coordinates (%s, %s)", (latitude, longitude) => {
    expect(googleMapsDirectionsUrl(latitude, longitude)).toBeNull();
  });
});
