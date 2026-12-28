import { app } from "electron";
import { join } from "path";
import { existsSync, readFileSync } from "fs";
import type { EditorType } from "../../shared/types";
import { writeFileAtomic } from "../atomicWrite";
import { getActiveWorkspaceId } from "../workspaces";

function editorUrlFilePath(): string {
  return join(app.getPath("userData"), "editor-urls.json");
}

function loadAll(): Record<string, string> {
  const filePath = editorUrlFilePath();
  if (!existsSync(filePath)) return {};
  try {
    const raw: Record<string, string> = JSON.parse(readFileSync(filePath, "utf-8"));
    // Migration: legacy keys had no workspace prefix (e.g. "vscode") → "default:vscode"
    const migrated: Record<string, string> = {};
    let needsWrite = false;
    for (const [key, value] of Object.entries(raw)) {
      if (!key.includes(":")) {
        migrated[`default:${key}`] = value;
        needsWrite = true;
      } else {
        migrated[key] = value;
      }
    }
    if (needsWrite) {
      writeFileAtomic(editorUrlFilePath(), JSON.stringify(migrated)).catch(() => undefined);
    }
    return migrated;
  } catch {
    return {};
  }
}

// Loaded on first use, not at module init: index.ts may still have to set the userData path.
let urlCache: Record<string, string> | null = null;

function getUrls(): Record<string, string> {
  urlCache ??= loadAll();
  return urlCache;
}

export function resetEditorUrls(): void {
  urlCache = null;
}

function urlKey(type: EditorType): string {
  return `${getActiveWorkspaceId()}:${type}`;
}

export function loadEditorUrl(type: EditorType): string | null {
  return getUrls()[urlKey(type)] ?? null;
}

export async function saveEditorUrl(type: EditorType, url: string): Promise<void> {
  const urls = getUrls();
  urls[urlKey(type)] = url;
  await writeFileAtomic(editorUrlFilePath(), JSON.stringify(urls));
}
