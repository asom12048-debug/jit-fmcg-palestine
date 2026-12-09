export type Coordinates = { latitude: number | null; longitude: number | null };

function validPair(point: Coordinates | null | undefined) {
 if (!point) return null;
 const { latitude, longitude } = point;
 if (typeof latitude !== "number" || typeof longitude !== "number" || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
 return { latitude, longitude };
}

export function deliveryDirections(snapshot?: Coordinates | null, registration?: Coordinates | null) {
 const saved = validPair(snapshot);
 const point = saved ?? validPair(registration);
 if (!point) return null;
 const url = new URL("https://<scrubbed-url-domain>/maps/dir/");
 url.search = new URLSearchParams({ api: "1", destination: `${point.latitude},${point.longitude}`, travelmode: "driving", dir_action: "navigate" }).toString();
 return { href: url.href, source: saved ? "order" as const : "registration" as const };
}
