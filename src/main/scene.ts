import { app } from "electron";
import { join } from "path";
import { existsSync, readFileSync, renameSync } from "fs";
import { writeFileAtomic, writeFileAtomicSync } from "./atomicWrite";
import { isKnownWorkspace } from "./workspaces";

// Set after an import: the renderer still holds the previous canvas and must not write it
// over the imported one. Cleared when the renderer loads a scene again.
let savingSuspended = false;

function sceneFilePath(workspaceId: string): string {
  return join(app.getPath("userData"), `scene-${workspaceId}.json`);
}

function isValidScene(json: string): boolean {
  try {
    return Array.isArray((JSON.parse(json) as { elements?: unknown } | null)?.elements);
  } catch {
    return false;
  }
}

export function loadScene(workspaceId: string): string | null {
  savingSuspended = false;
  if (!isKnownWorkspace(workspaceId)) return null;
  const filePath = sceneFilePath(workspaceId);
  if (!existsSync(filePath)) return null;

  const json = readFileSync(filePath, "utf-8");
  if (isValidScene(json)) return json;

  // The canvas opens empty and is saved again: keep the damaged file so it can be repaired.
  renameSync(filePath, `${filePath}.corrupt-${Date.now()}`);
  return null;
}

export async function saveScene(workspaceId: string, json: string): Promise<void> {
  if (savingSuspended || !isKnownWorkspace(workspaceId)) return;
  await writeFileAtomic(sceneFilePath(workspaceId), json);
}

export function saveSceneSync(workspaceId: string, json: string): void {
  if (savingSuspended || !isKnownWorkspace(workspaceId)) return;
  writeFileAtomicSync(sceneFilePath(workspaceId), json);
}

export function suspendSceneSaving(): void {
  savingSuspended = true;
}
