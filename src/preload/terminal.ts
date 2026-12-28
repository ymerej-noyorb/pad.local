import { contextBridge, ipcRenderer } from "electron";
import type { AgentType, TerminalOutput } from "../shared/types";

const terminalApi = {
  terminalSpawn: (id: string, shell: string, cols: number, rows: number): Promise<TerminalOutput> =>
    ipcRenderer.invoke("terminal:spawn", id, shell, cols, rows),
  agentSpawn: (
    id: string,
    agentType: AgentType,
    cols: number,
    rows: number
  ): Promise<TerminalOutput> => ipcRenderer.invoke("agent:spawn", id, agentType, cols, rows),
  devServerSpawn: (id: string, cols: number, rows: number): Promise<TerminalOutput> =>
    ipcRenderer.invoke("devServer:spawn", id, cols, rows),
  terminalWrite: (id: string, data: string): Promise<void> =>
    ipcRenderer.invoke("terminal:write", id, data),
  terminalResize: (id: string, cols: number, rows: number): Promise<void> =>
    ipcRenderer.invoke("terminal:resize", id, cols, rows),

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
  }
};

contextBridge.exposeInMainWorld("terminalApi", terminalApi);
