import { ElectronAPI } from "@electron-toolkit/preload";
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

declare global {
  interface Window {
    electron: ElectronAPI;
    api: {
      listWorkspaces: () => Promise<WorkspacesState>;
      createWorkspace: (name: string) => Promise<WorkspacesState>;
      renameWorkspace: (id: string, name: string) => Promise<WorkspacesState>;
      deleteWorkspace: (id: string) => Promise<WorkspacesState>;
      switchWorkspace: (id: string) => Promise<WorkspacesState>;
      chooseWorkspaceFolder: (id: string) => Promise<WorkspacesState>;

      chooseProject: () => Promise<ProjectInfo | null>;
      createProject: (devCommand: string | null) => Promise<WorkspacesState>;

      saveScene: (workspaceId: string, json: string) => Promise<void>;
      saveSceneSync: (workspaceId: string, json: string) => void;
      loadScene: (workspaceId: string) => Promise<string | null>;

      detectEditors: () => Promise<EditorInfo[]>;
      startEditor: (type: EditorType) => Promise<void>;
      checkEditorReady: (type: EditorType) => Promise<boolean>;
      onEditorReady: (callback: (type: EditorType) => void) => () => void;
      checkEditorError: (type: EditorType) => Promise<EditorError | null>;
      onEditorError: (callback: (type: EditorType, error: EditorError) => void) => () => void;
      getEditorPort: (type: EditorType) => Promise<number>;
      loadEditorUrl: (type: EditorType) => Promise<string | null>;
      saveEditorUrl: (type: EditorType, url: string) => Promise<void>;

      detectAgents: () => Promise<AgentInfo[]>;
      detectShells: () => Promise<ShellInfo[]>;

      browserSetTouchEmulation: (webContentsId: number, enabled: boolean) => Promise<void>;
      onOpenBrowserPanel: (callback: (url: string) => void) => () => void;
      getCursorPosition: () => Promise<{ x: number; y: number }>;

      getServer: (terminalId: string) => Promise<ServerAddress | null>;
      onServer: (callback: (terminalId: string, server: ServerAddress) => void) => () => void;

      terminalPreloadPath: string;

      terminalSpawn: (
        id: string,
        shell: string,
        cols: number,
        rows: number
      ) => Promise<TerminalOutput>;
      terminalWrite: (id: string, data: string) => Promise<void>;
      terminalResize: (id: string, cols: number, rows: number) => Promise<void>;
      onTerminalData: (callback: (id: string, output: TerminalOutput) => void) => () => void;

      versions: { electron: string; node: string; chrome: string };
      findNewerVersion: () => Promise<string | null>;
      openExternal: (url: string) => void;

      getStoragePath: () => Promise<string>;
      listDataFiles: () => Promise<DataFile[]>;
      readDataFile: (name: string) => Promise<string>;
      deleteDataFile: (name: string) => Promise<void>;
      openStorageFolder: () => Promise<void>;
      exportData: () => Promise<{ success: boolean }>;
      importData: () => Promise<{ success: boolean; filesImported?: number }>;
    };
  }
}
