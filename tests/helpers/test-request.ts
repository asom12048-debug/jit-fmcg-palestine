const testOrigin = `<scrubbed-url-domain>"localhost"}`;

export function testRequest(path: string, query = "") {
  const url = new URL(path, testOrigin);
  url.search = query;
  return new Request(url);
}
