import { ipcMain, webContents, screen, BrowserWindow, dialog } from "electron";
import { loadScene, saveScene, saveSceneSync, suspendSceneSaving } from "./scene";
import { findNewerVersion } from "./updates";
import { startEditor, getEditorReady, getEditorError, getEditorPort } from "./editor";
import { loadEditorUrl, resetEditorUrls, saveEditorUrl } from "./editor/state";
import { detectEditors } from "./editor/detect";
import { detectShells, findDetectedShell } from "./terminal/detect";
import { spawnTerminal, writeTerminal, resizeTerminal, resetTerminalCwds } from "./terminal";
import {
  getWorkspacesState,
  loadWorkspaces,
  createWorkspace,
  renameWorkspace,
  deleteWorkspace,
  switchWorkspace
} from "./workspaces";
import {
  listDataFiles,
  readDataFile,
  deleteDataFile,
  openStorageFolder,
  getStoragePath,
  exportData,
  importData
} from "./storage";
import type { EditorType } from "../shared/types";

export function registerIpcHandlers(): void {
  ipcMain.handle("workspace:list", () => getWorkspacesState());
  ipcMain.handle("workspace:create", (_event, name: string) => createWorkspace(name));
  ipcMain.handle("workspace:rename", (_event, id: string, name: string) =>
    renameWorkspace(id, name)
  );
  ipcMain.handle("workspace:delete", (_event, id: string) => deleteWorkspace(id));
  ipcMain.handle("workspace:switch", (_event, id: string) => switchWorkspace(id));

  ipcMain.handle("scene:load", (_event, workspaceId: string) => loadScene(workspaceId));
  ipcMain.handle("scene:save", (_event, workspaceId: string, json: string) =>
    saveScene(workspaceId, json)
  );
  // Synchronous on purpose: the renderer sends it while its page is closing.
  ipcMain.on("scene:saveSync", (event, workspaceId: string, json: string) => {
    try {
      saveSceneSync(workspaceId, json);
    } catch (error) {
      console.error("[scene] Failed to save on close:", error);
    }
    event.returnValue = null; // unblocks the renderer
  });

  ipcMain.handle("editor:detect", () => detectEditors());
  ipcMain.handle("editor:start", (_event, type: EditorType) => startEditor(type));
  ipcMain.handle("editor:ready?", (_event, type: EditorType) => getEditorReady(type));
  ipcMain.handle("editor:error?", (_event, type: EditorType) => getEditorError(type));
  ipcMain.handle("editor:port", (_event, type: EditorType) => getEditorPort(type));
  ipcMain.handle("editor:url:load", (_event, type: EditorType) => loadEditorUrl(type));
  ipcMain.handle("editor:url:save", (_event, type: EditorType, url: string) =>
    saveEditorUrl(type, url)
  );

  ipcMain.handle("update:check", () => findNewerVersion());

  ipcMain.handle("shell:detect", () => detectShells());

  ipcMain.handle(
    "terminal:spawn",
    (_event, id: string, shell: string, cols: number, rows: number) => {
      const detectedShell = findDetectedShell(shell);
      if (!detectedShell) throw new Error(`Shell not detected on this machine: ${shell}`);
      return spawnTerminal(id, detectedShell.path, cols, rows);
    }
  );
  ipcMain.handle("terminal:write", (_event, id: string, data: string) => writeTerminal(id, data));
  ipcMain.handle("terminal:resize", (_event, id: string, cols: number, rows: number) =>
    resizeTerminal(id, cols, rows)
  );

  ipcMain.handle("cursor:getPosition", (event) => {
    const cursorPos = screen.getCursorScreenPoint();
    const win = BrowserWindow.fromWebContents(event.sender);
    const contentBounds = win?.getContentBounds() ?? { x: 0, y: 0 };
    return { x: cursorPos.x - contentBounds.x, y: cursorPos.y - contentBounds.y };
  });

  ipcMain.handle("storage:path", () => getStoragePath());
  ipcMain.handle("storage:list", () => listDataFiles());
  ipcMain.handle("storage:read", (_event, name: string) => readDataFile(name));
  ipcMain.handle("storage:delete", (_event, name: string) => deleteDataFile(name));
  ipcMain.handle("storage:openFolder", () => openStorageFolder());

  ipcMain.handle("storage:export", async () => {
    const date = new Date().toISOString().slice(0, 10);
    const result = await dialog.showSaveDialog({
      title: "Export app data",
      defaultPath: `padlocal-backup-${date}.json`,
      filters: [{ name: "pad.local backup", extensions: ["json"] }]
    });
    if (result.canceled || !result.filePath) return { success: false };
    exportData(result.filePath);
    return { success: true };
  });

  ipcMain.handle("storage:import", async (event) => {
    const result = await dialog.showOpenDialog({
      title: "Import app data",
      filters: [{ name: "pad.local backup", extensions: ["json"] }],
      properties: ["openFile"]
    });
    if (result.canceled || !result.filePaths[0]) return { success: false };
    const filesImported = importData(result.filePaths[0]);
    // Apply the imported data now: anything still in memory would overwrite it.
    suspendSceneSaving();
    loadWorkspaces();
    resetEditorUrls();
    resetTerminalCwds();
    event.sender.reload();
    return { success: true, filesImported };
  });

  ipcMain.handle(
    "browser:setTouchEmulation",
    async (_event, webContentsId: number, enabled: boolean) => {
      const wc = webContents.fromId(webContentsId);
      if (!wc) return;
      try {
        if (!wc.debugger.isAttached()) wc.debugger.attach("1.3");
        await wc.debugger.sendCommand("Emulation.setTouchEmulationEnabled", {
          enabled,
          maxTouchPoints: 5
        });
        await wc.debugger.sendCommand("Emulation.setEmitTouchEventsForMouse", {
          enabled,
          configuration: "mobile"
        });
      } catch {
        // DevTools is open and holds the debugger — silently skip
      }
    }
  );
}
