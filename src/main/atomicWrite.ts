import { renameSync, rmSync, writeFileSync } from "fs";
import { writeFile } from "fs/promises";

const RENAME_RETRY_DELAY_MS = 50;
const MAX_RENAME_ATTEMPTS = 5;

// Latest write or removal requested for each file. An older write that finishes late must
// never replace newer content.
const latestVersions = new Map<string, number>();

function nextVersion(filePath: string): number {
  const version = (latestVersions.get(filePath) ?? 0) + 1;
  latestVersions.set(filePath, version);
  return version;
}

// Write to a temporary file, then rename it over the target: if the app stops at any point,
// the target still holds its previous content instead of a truncated one.
export async function writeFileAtomic(filePath: string, content: string): Promise<void> {
  const version = nextVersion(filePath);
  const temporaryPath = `${filePath}.${version}.tmp`;
  await writeFile(temporaryPath, content, { encoding: "utf-8", flush: true });

  for (let attempt = 1; latestVersions.get(filePath) === version; attempt++) {
    try {
      renameSync(temporaryPath, filePath);
      return;
    } catch (error) {
      // On Windows, an antivirus or indexer can briefly lock the target.
      if (attempt >= MAX_RENAME_ATTEMPTS) {
        rmSync(temporaryPath, { force: true });
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, RENAME_RETRY_DELAY_MS));
    }
  }
  rmSync(temporaryPath, { force: true });
}

export function writeFileAtomicSync(filePath: string, content: string): void {
  const temporaryPath = `${filePath}.${nextVersion(filePath)}.tmp`;
  writeFileSync(temporaryPath, content, { encoding: "utf-8", flush: true });
  try {
    renameSync(temporaryPath, filePath);
  } catch {
    // The target is locked and there is no time to wait: overwrite it in place.
    writeFileSync(filePath, content, { encoding: "utf-8", flush: true });
    rmSync(temporaryPath, { force: true });
  }
}

export function removeFile(filePath: string): void {
  nextVersion(filePath);
  rmSync(filePath, { force: true });
}
