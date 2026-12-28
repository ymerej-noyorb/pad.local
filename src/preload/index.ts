import { contextBridge, ipcRenderer, shell } from "electron";
import { electronAPI } from "@electron-toolkit/preload";
import { join } from "path";
import type {
  AgentInfo,
  EditorType,
  EditorError,
  EditorInfo,
  ProjectInfo,
  ServerAddress,
  ShellInfo,
  TerminalOutput,
  WorkspacesState,
  DataFile
} from "../shared/types";

const api = {
  listWorkspaces: (): Promise<WorkspacesState> => ipcRenderer.invoke("workspace:list"),
  createWorkspace: (name: string): Promise<WorkspacesState> =>
    ipcRenderer.invoke("workspace:create", name),
  renameWorkspace: (id: string, name: string): Promise<WorkspacesState> =>
    ipcRenderer.invoke("workspace:rename", id, name),
  deleteWorkspace: (id: string): Promise<WorkspacesState> =>
    ipcRenderer.invoke("workspace:delete", id),
  switchWorkspace: (id: string): Promise<WorkspacesState> =>
    ipcRenderer.invoke("workspace:switch", id),
  chooseWorkspaceFolder: (id: string): Promise<WorkspacesState> =>
    ipcRenderer.invoke("workspace:chooseFolder", id),

  chooseProject: (): Promise<ProjectInfo | null> => ipcRenderer.invoke("project:choose"),
  createProject: (devCommand: string | null): Promise<WorkspacesState> =>
    ipcRenderer.invoke("project:create", devCommand),

  saveScene: (workspaceId: string, json: string): Promise<void> =>
    ipcRenderer.invoke("scene:save", workspaceId, json),
  saveSceneSync: (workspaceId: string, json: string): void => {
    ipcRenderer.sendSync("scene:saveSync", workspaceId, json);
  },
  loadScene: (workspaceId: string): Promise<string | null> =>
    ipcRenderer.invoke("scene:load", workspaceId),

  detectEditors: (): Promise<EditorInfo[]> => ipcRenderer.invoke("editor:detect"),
  startEditor: (type: EditorType): Promise<void> => ipcRenderer.invoke("editor:start", type),
  checkEditorReady: (type: EditorType): Promise<boolean> =>
    ipcRenderer.invoke("editor:ready?", type),
  onEditorReady: (callback: (type: EditorType) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, type: EditorType): void => callback(type);
    ipcRenderer.on("editor:ready", handler);
    return () => {
      ipcRenderer.removeListener("editor:ready", handler);
    };
  },
  checkEditorError: (type: EditorType): Promise<EditorError | null> =>
    ipcRenderer.invoke("editor:error?", type),
  onEditorError: (callback: (type: EditorType, error: EditorError) => void): (() => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      type: EditorType,
      error: EditorError
    ): void => callback(type, error);
    ipcRenderer.on("editor:error", handler);
    return () => {
      ipcRenderer.removeListener("editor:error", handler);
    };
  },
  getEditorPort: (type: EditorType): Promise<number> => ipcRenderer.invoke("editor:port", type),
  loadEditorUrl: (type: EditorType): Promise<string | null> =>
    ipcRenderer.invoke("editor:url:load", type),
  saveEditorUrl: (type: EditorType, url: string): Promise<void> =>
    ipcRenderer.invoke("editor:url:save", type, url),

  detectAgents: (): Promise<AgentInfo[]> => ipcRenderer.invoke("agent:detect"),
  detectShells: (): Promise<ShellInfo[]> => ipcRenderer.invoke("shell:detect"),

  terminalSpawn: (id: string, shell: string, cols: number, rows: number): Promise<TerminalOutput> =>
    ipcRenderer.invoke("terminal:spawn", id, shell, cols, rows),
  terminalWrite: (id: string, data: string): Promise<void> =>
    ipcRenderer.invoke("terminal:write", id, data),
  terminalResize: (id: string, cols: number, rows: number): Promise<void> =>
    ipcRenderer.invoke("terminal:resize", id, cols, rows),
  browserSetTouchEmulation: (webContentsId: number, enabled: boolean): Promise<void> =>
    ipcRenderer.invoke("browser:setTouchEmulation", webContentsId, enabled),
  onOpenBrowserPanel: (callback: (url: string) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, url: string): void => callback(url);
    ipcRenderer.on("browser:openPanel", handler);
    return () => {
      ipcRenderer.removeListener("browser:openPanel", handler);
    };
  },
  getCursorPosition: (): Promise<{ x: number; y: number }> =>
    ipcRenderer.invoke("cursor:getPosition"),

  getServer: (terminalId: string): Promise<ServerAddress | null> =>
    ipcRenderer.invoke("terminal:server?", terminalId),
  onServer: (callback: (terminalId: string, server: ServerAddress) => void): (() => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      terminalId: string,
      server: ServerAddress
    ): void => callback(terminalId, server);
    ipcRenderer.on("terminal:server", handler);
    return () => {
      ipcRenderer.removeListener("terminal:server", handler);
    };
  },

  terminalPreloadPath: join(__dirname, "terminal.js"),

  onTerminalData: (callback: (id: string, output: TerminalOutput) => void): (() => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      { id, data, end }: { id: string } & TerminalOutput
    ): void => {
      callback(id, { data, end });
    };
    ipcRenderer.on("terminal:data", handler);
    return () => {
      ipcRenderer.removeListener("terminal:data", handler);
    };
  },

  versions: {
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome
  },

  findNewerVersion: (): Promise<string | null> => ipcRenderer.invoke("update:check"),

  openExternal: (url: string): void => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
  },

  getStoragePath: (): Promise<string> => ipcRenderer.invoke("storage:path"),
  listDataFiles: (): Promise<DataFile[]> => ipcRenderer.invoke("storage:list"),
  readDataFile: (name: string): Promise<string> => ipcRenderer.invoke("storage:read", name),
  deleteDataFile: (name: string): Promise<void> => ipcRenderer.invoke("storage:delete", name),
  openStorageFolder: (): Promise<void> => ipcRenderer.invoke("storage:openFolder"),
  exportData: (): Promise<{ success: boolean }> => ipcRenderer.invoke("storage:export"),
  importData: (): Promise<{ success: boolean; filesImported?: number }> =>
    ipcRenderer.invoke("storage:import")
};

contextBridge.exposeInMainWorld("electron", electronAPI);
contextBridge.exposeInMainWorld("api", api);
