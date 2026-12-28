// Lets the user type "localhost:3000" or "example.com".
export function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `http://${trimmed}`;
}

export function isLocalUrl(url: string): boolean {
  return URL.parse(normalizeUrl(url))?.hostname === "localhost";
}

// Keeps the page that was open, on the address the server uses now.
export function moveToServer(savedUrl: string, serverUrl: string): string {
  const saved = URL.parse(savedUrl);
  if (!saved) return serverUrl;
  return new URL(saved.pathname + saved.search + saved.hash, serverUrl).href;
}
