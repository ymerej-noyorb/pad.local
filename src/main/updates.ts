import { app, net } from "electron";

const LATEST_RELEASE_API_URL =
  "https://api.github.com/repos/ymerej-noyorb/pad.local/releases/latest";
const REQUEST_TIMEOUT_MS = 10_000;
const VERSION_REGEX = /^v?(\d+)\.(\d+)\.(\d+)$/;

function parseVersion(version: string): number[] | null {
  const match = VERSION_REGEX.exec(version);
  return match ? match.slice(1).map(Number) : null;
}

function isNewer(candidate: number[], current: number[]): boolean {
  const index = candidate.findIndex((part, position) => part !== current[position]);
  return index !== -1 && candidate[index] > current[index];
}

// Returns the latest published version if it is newer than this one. Being offline is normal,
// so a failed check is not an error for the user.
export async function findNewerVersion(): Promise<string | null> {
  // Developers running the source update it with git.
  if (!app.isPackaged) return null;
  try {
    const response = await net.fetch(LATEST_RELEASE_API_URL, {
      credentials: "omit",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    if (!response.ok) return null;
    const { tag_name: tagName }: { tag_name?: unknown } = await response.json();
    const latest = parseVersion(String(tagName));
    const current = parseVersion(app.getVersion());
    if (!latest || !current || !isNewer(latest, current)) return null;
    return latest.join(".");
  } catch (error) {
    console.warn("Update check failed:", error instanceof Error ? error.message : String(error));
    return null;
  }
}
