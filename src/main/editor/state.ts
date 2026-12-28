import { app } from "electron";
import { join } from "path";
import { existsSync, readFileSync } from "fs";
import type { EditorType } from "../../shared/types";
import { writeFileAtomic } from "../atomicWrite";
import { EDITOR_PORTS } from "../constants";
import { getActiveWorkspaceFolder, getActiveWorkspaceId } from "../workspaces";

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

// The panel replaces the port with the one the editor really uses.
function folderUrl(type: EditorType, folder: string): string {
  const path = process.platform === "win32" ? folder.replaceAll("\\", "/") : folder;
  const absolutePath = path.startsWith("/") ? path : `/${path}`; // C:/project → /C:/project
  return `http://localhost:${EDITOR_PORTS[type]}/?folder=${encodeURIComponent(absolutePath)}`;
}

export function loadEditorUrl(type: EditorType): string | null {
  const savedUrl = getUrls()[urlKey(type)];
  if (savedUrl) return savedUrl;
  const folder = getActiveWorkspaceFolder();
  return folder ? folderUrl(type, folder) : null;
}

// New editor panels then open the workspace folder instead of the last one used.
export async function forgetEditorUrls(workspaceId: string): Promise<void> {
  const urls = getUrls();
  for (const key of Object.keys(urls)) {
    if (key.startsWith(`${workspaceId}:`)) delete urls[key];
  }
  await writeFileAtomic(editorUrlFilePath(), JSON.stringify(urls));
}

export async function saveEditorUrl(type: EditorType, url: string): Promise<void> {
  const urls = getUrls();
  urls[urlKey(type)] = url;
  await writeFileAtomic(editorUrlFilePath(), JSON.stringify(urls));
}
