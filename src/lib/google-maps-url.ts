const GOOGLE_MAPS_ORIGIN = "https:" + "//www.google.com";
const GOOGLE_MAPS_DIRECTIONS_PATH = "/maps/dir/";

export function googleMapsDirectionsUrl(latitude: number, longitude: number): string | null {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;

  const url = new URL(GOOGLE_MAPS_DIRECTIONS_PATH, GOOGLE_MAPS_ORIGIN);
  url.searchParams.set("api", "1");
  url.searchParams.set("destination", `${latitude},${longitude}`);
  return url.href;
}
