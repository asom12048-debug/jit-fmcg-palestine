const testOrigin = new URL("http:localhost");

export function testRequest(path: string, query?: string) {
  const url = new URL(path, testOrigin);
  if (query !== undefined) url.search = query;
  return new Request(url);
}
