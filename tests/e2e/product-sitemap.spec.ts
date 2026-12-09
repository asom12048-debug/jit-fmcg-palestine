import { expect, test } from "@playwright/test";

const ns = new URL("http:www.sitemaps.org/schemas/sitemap/0.9").href;
const localOrigin = new URL("http:127.0.0.1:3100").origin;

test("published sitemap links open anonymously and match product canonicals", async ({ request, page, baseURL }) => {
  test.skip(process.env.RUN_DB_E2E !== "true", "Requires the isolated seeded PostgreSQL app");
  test.setTimeout(120_000);
  const canonical = process.env.PUBLIC_SITE_URL;
  if (!canonical || !URL.canParse(canonical) || new URL(canonical).protocol !== "https:") throw new Error("Expected a valid HTTPS PUBLIC_SITE_URL from the PostgreSQL E2E harness");
  if (!baseURL || new URL(baseURL).origin !== localOrigin) throw new Error("Expected the isolated local test app");
  const options = { maxRedirects: 0, timeout: 30_000 };

  const robots = await request.get("/robots.txt", options);
  expect(robots.status(), "robots.txt").toBe(200);
  expect((await robots.text()).split(/\r?\n/).map(line => line.trim())).toContain(`Sitemap: ${new URL("/sitemap.xml", canonical).href}`);
  const sitemap = await request.get("/sitemap.xml", options);
  expect(sitemap.status(), "sitemap.xml").toBe(200);
  expect(sitemap.headers()["content-type"]).toMatch(/\b(?:application|text)\/xml\b/i);
  const { valid, urls } = await page.evaluate(({ xml, ns }) => {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const root = doc.documentElement;
    if (root.localName !== "urlset" || root.namespaceURI !== ns || doc.querySelector("parsererror")) return { valid: false, urls: [] };
    const urls = Array.from(root.children, entry => {
      const locations = Array.from(entry.children).filter(child => child.localName === "loc" && child.namespaceURI === ns);
      return entry.localName === "url" && entry.namespaceURI === ns && locations.length === 1 && !locations[0].children.length ? locations[0].textContent?.trim() ?? "" : "";
    });
    return { valid: urls.every(Boolean), urls };
  }, { xml: await sitemap.text(), ns });
  expect(valid, "sitemap must be a valid URL set").toBe(true);
  expect(urls.length, "seeded sitemap must not be empty").toBeGreaterThan(0);
  expect(new Set(urls).size, "duplicate sitemap links").toBe(urls.length);

  for (const loc of urls) {
    await test.step(`Check ${loc}`, async () => {
      const url = new URL(loc);
      expect(url.origin).toBe(new URL(canonical).origin);
      expect(url.href).toBe(loc);
      expect(url.pathname).toMatch(/^\/products\/[^/]+$/);
      expect(`${url.username}${url.password}${url.search}${url.hash}`).toBe("");
      // Use the canonical path, but send requests only to the local app.
      const response = await request.get(url.pathname, { ...options, headers: { "User-Agent": "Googlebot" } });
      expect(response.status(), `${loc} must open without a session or redirect`).toBe(200);
      expect(response.headers()["content-type"]).toMatch(/text\/html/i);
      expect(response.headers()["x-robots-tag"] ?? "").not.toMatch(/\b(?:noindex|none)\b/i);
      const meta = await page.evaluate(html => {
        const doc = new DOMParser().parseFromString(html, "text/html");
        return {
          canonical: Array.from(doc.querySelectorAll('link[rel~="canonical"]'), node => node.getAttribute("href")),
          robots: Array.from(doc.querySelectorAll('meta[name="robots" i], meta[name="googlebot" i]'), node => node.getAttribute("content") ?? ""),
        };
      }, await response.text());
      expect(meta.canonical).toEqual([loc]);
      expect(meta.robots.join(",")).not.toMatch(/\b(?:noindex|none)\b/i);
      await response.dispose();
    });
  }
});
