import { deliveryDirections, type Coordinates } from "./delivery-directions";

export function customerDialLink(phone: string | null | undefined) {
 const value = phone?.trim();
 return value && /^\+[1-9]\d{6,14}$/.test(value) ? `tel:${value}` : null;
}

export function driverStopLinks(snapshot: Coordinates, registration: Coordinates, phone: string | null) {
 const directions = deliveryDirections(snapshot, registration);
 const dial = customerDialLink(phone);
 if (!directions) return { directions, dial, preview: null, googleMaps: null, gpsStatus: "missing" as const };
 const point = directions.source === "order" ? snapshot : registration;
 const latitude = point.latitude!, longitude = point.longitude!;
 const pin = new URL("https://<scrubbed-url-domain>/maps/search/");
 pin.search = new URLSearchParams({ api: "1", query: `${latitude},${longitude}` }).toString();
 const links = { directions, dial, googleMaps: pin.href, gpsStatus: directions.source };
 if (Math.abs(latitude) >= 85.05) return { ...links, preview: null };
 const bbox = [Math.max(-180, longitude - 0.004), Math.max(-85.05, latitude - 0.003), Math.min(180, longitude + 0.004), Math.min(85.05, latitude + 0.003)].join(",");
 const preview = new URL("https://<scrubbed-url-domain>/export/embed.html");
 preview.search = new URLSearchParams({ bbox, layer: "mapnik", marker: `${latitude},${longitude}` }).toString();
 return { ...links, preview: preview.href };
}
